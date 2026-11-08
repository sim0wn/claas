import { and, eq } from "drizzle-orm";
import { Code2 } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import * as z from "zod";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Trace,
  TraceLine,
  TraceTitle,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  deploymentLog as deploymentLogTable,
  deployment as deploymentTable,
  lab as labTable,
} from "@/schema";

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
    .select()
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
  const [{ Deployment }] = records;
  return (
    <>
      <TerminalSimulator
        endpointUrl={Deployment?.endpointUrl}
        ipAddress={Deployment?.ipAddress}
        sshCommand={Deployment?.sshCommand}
        status={Deployment?.status || "inactive"}
      />
    </>
  );
}
