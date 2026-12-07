import { and, eq, isNull, or } from "drizzle-orm";

import { requireLabRoute } from "@/lib/authorization";
import { database } from "@/lib/database";
import { deployment as deploymentTable } from "@/schema";

import { TerminalSimulator } from "./_components/terminal-simulator";

export default async function TerminalPage({
  params,
}: PageProps<"/organizations/[organizationId]/courses/[courseId]/lessons/[lessonId]/labs/[labId]/terminal">) {
  const { courseId, labId, lessonId, organizationId } = await params;
  const { labId: lab, member } = await requireLabRoute(
    organizationId,
    courseId,
    lessonId,
    labId,
  );

  const [deployment] = await database
    .select({ status: deploymentTable.status })
    .from(deploymentTable)
    .where(
      and(
        eq(deploymentTable.labId, lab),
        eq(deploymentTable.organizationId, organizationId),
        eq(deploymentTable.status, "running"),
        member
          ? or(
              eq(deploymentTable.memberId, member.id),
              isNull(deploymentTable.memberId),
            )
          : isNull(deploymentTable.memberId),
      ),
    )
    .limit(1);
  if (!deployment) {
    return <p>A instância ainda não foi iniciada</p>;
  }
  return <TerminalSimulator status={deployment.status} />;
}
