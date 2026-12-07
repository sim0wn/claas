import * as z from "zod";

import { requireDeploymentAccess } from "@/lib/authorization";
import { getDeploymentSnapshot } from "@/lib/deployment";
import { recoverStaleDeployment } from "@/lib/deployment-recovery";
import { isDeploymentInProgress } from "@/lib/deployment-status";
import { createLogger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const log = createLogger("deployment-stream");
const POLL_INTERVAL_MS = 2_000;

/**
 * Server-Sent Events com o andamento de uma implantação: novos logs, status,
 * custos e saídas. Encerra (evento `done`) quando o provisionamento termina.
 */
export async function GET(
  request: Request,
  ctx: RouteContext<"/api/deployments/[deploymentId]/stream">,
) {
  const parsed = z.coerce
    .number()
    .int()
    .positive()
    .safeParse((await ctx.params).deploymentId);
  if (!parsed.success) {
    return Response.json({ error: "Implantação inválida." }, { status: 400 });
  }
  const deploymentId = parsed.data;
  await requireDeploymentAccess(deploymentId);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      let lastLogId = 0;
      let lastOutputs = "";

      try {
        while (!request.signal.aborted) {
          await recoverStaleDeployment(deploymentId);
          const snapshot = await getDeploymentSnapshot(deploymentId, lastLogId);
          if (!snapshot) break;

          const outputs = JSON.stringify(snapshot.outputs);
          send("update", {
            deployment: snapshot.deployment,
            logs: snapshot.logs,
            outputs: outputs === lastOutputs ? undefined : snapshot.outputs,
          });
          lastLogId = snapshot.logs.at(-1)?.id ?? lastLogId;
          lastOutputs = outputs;

          if (!isDeploymentInProgress(snapshot.deployment.status)) break;
          await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        }
        send("done", {});
      } catch (error) {
        log.error({ deploymentId, err: error }, "deployment stream failed");
        send("error", {
          message: "Não foi possível acompanhar a implantação.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
    },
  });
}
