import { eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { auth, database } from "@/lib";
import { deployment, deploymentLog, deploymentOutput } from "@/schema";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ deploymentId: string }> },
) {
  const { deploymentId } = await params;
  const depId = Number.parseInt(deploymentId, 10);

  if (Number.isNaN(depId)) {
    return NextResponse.json(
      { error: "Invalid deployment ID" },
      { status: 400 },
    );
  }

  const records = await database
    .select()
    .from(deployment)
    .where(eq(deployment.id, depId));

  if (records.length === 0) {
    return NextResponse.json(
      { error: "Deployment not found" },
      { status: 404 },
    );
  }

  const record = records[0];
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  const organization = await auth.api.getOrganization({ headers });
  const member = await auth.api.getActiveMember({ headers });
  if (
    !session ||
    !organization ||
    !member ||
    record.organizationId !== organization.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (
    record.memberId !== null &&
    record.memberId !== member.id &&
    session.user.role !== "admin"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [logs, outputs] = await Promise.all([
    database
      .select()
      .from(deploymentLog)
      .where(eq(deploymentLog.deploymentId, depId)),
    database
      .select()
      .from(deploymentOutput)
      .where(eq(deploymentOutput.deploymentId, depId)),
  ]);

  return NextResponse.json({
    deployment: {
      endpointUrl: record.endpointUrl,
      expiresAt: record.expiresAt,
      id: record.id,
      ipAddress: record.ipAddress,
      sshCommand: record.sshCommand,
    },
    events: logs,
    outputs: outputs.filter((output) => !output.sensitive),
    status: record.status,
  });
}
