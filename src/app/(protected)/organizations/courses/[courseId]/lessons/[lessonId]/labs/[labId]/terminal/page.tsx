import { and, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import * as z from "zod";

import { auth, database } from "@/lib";
import { deployment as deploymentTable, lab as labTable } from "@/schema";

import { TerminalSimulator } from "./_components/terminal-simulator";

export default async function TerminalPage({
  params,
}: {
  params: Promise<{
    courseId: string;
    labId: string;
    lessonId: string;
    organizationId: string;
  }>;
}) {
  const awaitedParams = await params;
  const headers = await nextHeaders();
  const { labId } = z
    .object({ labId: z.string().transform(Number) })
    .parse(awaitedParams);
  const member = await auth.api.getActiveMember({ headers });
  const records = await database
    .select({ status: deploymentTable.status })
    .from(deploymentTable)
    .innerJoin(labTable, eq(labTable.id, deploymentTable.labId))
    .where(
      and(
        eq(labTable.id, labId),
        eq(deploymentTable.memberId, member.id),
        eq(deploymentTable.status, "active"),
      ),
    );
  if (records.length === 0) {
    return <p>A instância ainda não foi iniciada</p>;
  }
  const [deployment] = records;
  return (
    <TerminalSimulator status={deployment.status || "inactive"} />
  );
}
