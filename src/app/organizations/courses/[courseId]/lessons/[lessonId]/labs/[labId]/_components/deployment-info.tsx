import { and, desc, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { notFound } from "next/navigation";

import { auth, database } from "@/lib";
import { recoverStaleDeployment } from "@/lib/deployment-recovery";
import {
  deploymentLog as deploymentLogTable,
  deploymentOutput as deploymentOutputTable,
  deployment as deploymentTable,
  labSubmission as labSubmissionTable,
  lab as labTable,
  member as memberTable,
} from "@/schema";

import { DeploymentInfoActions } from "./deployment-info-actions";

type DeploymentInfoProps = {
  courseId: string;
  labId: number;
  lessonId: number;
};

export async function DeploymentInfo({
  courseId,
  labId,
  lessonId,
}: DeploymentInfoProps) {
  const headers = await nextHeaders();
  const member = await auth.api.getActiveMember({ headers });
  const organization = await auth.api.getOrganization({ headers });
  if (!organization) notFound();

  const organizationId = organization.id;
  const labRecords = await database
    .select({ id: labTable.id })
    .from(labTable)
    .where(eq(labTable.id, labId));

  if (labRecords.length === 0) notFound();

  const deploymentRecords = await database
    .select()
    .from(deploymentTable)
    .leftJoin(memberTable, eq(memberTable.id, deploymentTable.memberId))
    .where(
      and(
        eq(deploymentTable.labId, labId),
        eq(deploymentTable.organizationId, organizationId),
      ),
    );

  let deploymentRecord = deploymentRecords
    .map(({ Deployment }) => Deployment)
    .filter(
      (deployment) =>
        deployment.memberId === null || deployment.memberId === member.id,
    )
    .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())
    .at(0);

  if (
    deploymentRecord &&
    (await recoverStaleDeployment(deploymentRecord.id))
  ) {
    const [recoveredDeployment] = await database
      .select()
      .from(deploymentTable)
      .where(eq(deploymentTable.id, deploymentRecord.id));
    if (recoveredDeployment) deploymentRecord = recoveredDeployment;
  }

  const [deploymentLogs, deploymentOutputs] = deploymentRecord
    ? await Promise.all([
        database
          .select()
          .from(deploymentLogTable)
          .where(eq(deploymentLogTable.deploymentId, deploymentRecord.id)),
        database
          .select()
          .from(deploymentOutputTable)
          .where(eq(deploymentOutputTable.deploymentId, deploymentRecord.id)),
      ])
    : [[], []];
  const [submission] = member
    ? await database
        .select({
          feedbackNotes: labSubmissionTable.feedbackNotes,
          reflectionNotes: labSubmissionTable.reflectionNotes,
          score: labSubmissionTable.score,
          status: labSubmissionTable.status,
        })
        .from(labSubmissionTable)
        .where(
          and(
            eq(labSubmissionTable.labId, labId),
            eq(labSubmissionTable.memberId, member.id),
          ),
        )
        .orderBy(desc(labSubmissionTable.updatedAt))
        .limit(1)
    : [];

  return (
    <DeploymentInfoActions
      courseId={courseId}
      deployment={
        deploymentRecord
          ? {
              actualCost: deploymentRecord.actualCost,
              endpointUrl: deploymentRecord.endpointUrl,
              estimatedCost: deploymentRecord.estimatedCost,
              expiresAt: deploymentRecord.expiresAt.toISOString(),
              id: deploymentRecord.id,
              ipAddress: deploymentRecord.ipAddress,
              reservedCost: deploymentRecord.reservedCost,
              sshCommand: deploymentRecord.sshCommand,
              status: deploymentRecord.status,
            }
          : null
      }
      labId={labId}
      lessonId={lessonId}
      logs={deploymentLogs.map((log) => ({
        id: log.id,
        message: log.message,
        status: log.status,
      }))}
      organizationId={organizationId}
      outputs={deploymentOutputs
        .filter((output) => !output.sensitive)
        .map((output) => ({
          key: output.key,
          value: output.value,
        }))}
      submission={
        submission
          ? {
              feedbackNotes: submission.feedbackNotes,
              reflectionNotes: submission.reflectionNotes,
              score: submission.score,
              status: submission.status,
            }
          : null
      }
    />
  );
}
