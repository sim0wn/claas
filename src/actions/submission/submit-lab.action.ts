"use server";

import { and, desc, eq, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLabParticipation } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { evaluateAssertions } from "@/lib/lab/assertions";
import { labPath } from "@/lib/paths";
import { assertion, deployment, labSubmission } from "@/schema";
import { submitLabValidation } from "@/validations";

export const submitLabAction = defineAction(
  "submitLab",
  submitLabValidation,
  async ({ labId, reflectionNotes }) => {
    const scope = await requireLabParticipation(labId);
    if (!scope.member)
      return fail("Apenas membros da instituição podem enviar.");

    const [activeDeployment] = await database
      .select({ id: deployment.id })
      .from(deployment)
      .where(
        and(
          eq(deployment.labId, labId),
          eq(deployment.status, "running"),
          or(
            eq(deployment.memberId, scope.member.id),
            isNull(deployment.memberId),
          ),
        ),
      )
      .orderBy(desc(deployment.updatedAt))
      .limit(1);
    if (!activeDeployment) {
      return fail(
        "Inicie uma instância em execução antes de enviar o laboratório.",
      );
    }

    const assertions = await database
      .select()
      .from(assertion)
      .where(eq(assertion.labId, labId));
    const summary = evaluateAssertions(
      assertions.map((item) => ({
        command: item.command,
        expectedOutput: item.expectedOutput ?? undefined,
        id: item.id,
        name: item.name,
        points: item.points,
      })),
    );

    const submission = {
      deploymentId: activeDeployment.id,
      enrollmentId: scope.enrollmentId,
      reflectionNotes,
      score: summary.totalScore,
      status: "submitted",
      submittedAt: new Date(),
      validationResults: summary.results,
    };
    const [existing] = await database
      .select({ id: labSubmission.id })
      .from(labSubmission)
      .where(
        and(
          eq(labSubmission.labId, labId),
          eq(labSubmission.memberId, scope.member.id),
        ),
      );

    if (existing) {
      await database
        .update(labSubmission)
        .set(submission)
        .where(eq(labSubmission.id, existing.id));
    } else {
      await database.insert(labSubmission).values({
        ...submission,
        hintsViewed: [],
        labId,
        memberId: scope.member.id,
      });
    }

    revalidatePath(labPath(scope), "layout");
    return ok({ score: summary.totalScore });
  },
);
