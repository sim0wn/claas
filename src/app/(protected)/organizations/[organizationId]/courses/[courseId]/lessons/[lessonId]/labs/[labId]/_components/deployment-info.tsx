import { and, desc, eq, isNull, or } from "drizzle-orm";
import { notFound } from "next/navigation";

import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { getDeploymentSnapshot } from "@/lib/deployment";
import { recoverStaleDeployment } from "@/lib/deployment-recovery";
import {
  deployment as deploymentTable,
  labSubmission as labSubmissionTable,
} from "@/schema";

import { DeploymentInfoActions } from "./deployment-info-actions";

type DeploymentInfoProps = {
  labId: number;
  organizationId: string;
};

export async function DeploymentInfo({
  labId,
  organizationId,
}: DeploymentInfoProps) {
  const { member } = await requireMembership(organizationId);

  // Laboratórios compartilhados têm `memberId` nulo; os individuais pertencem a um membro.
  const [latest] = await database
    .select({ id: deploymentTable.id })
    .from(deploymentTable)
    .where(
      and(
        eq(deploymentTable.labId, labId),
        eq(deploymentTable.organizationId, organizationId),
        member
          ? or(
              isNull(deploymentTable.memberId),
              eq(deploymentTable.memberId, member.id),
            )
          : isNull(deploymentTable.memberId),
      ),
    )
    .orderBy(desc(deploymentTable.updatedAt))
    .limit(1);

  if (latest) await recoverStaleDeployment(latest.id);
  const snapshot = latest ? await getDeploymentSnapshot(latest.id) : null;
  if (latest && !snapshot) notFound();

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
      deployment={snapshot?.deployment ?? null}
      labId={labId}
      logs={snapshot?.logs ?? []}
      outputs={snapshot?.outputs ?? []}
      submission={submission ?? null}
    />
  );
}
