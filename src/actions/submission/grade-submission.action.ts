"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireSubmissionAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { labPath } from "@/lib/paths";
import { labSubmission } from "@/schema";
import { gradeSubmissionValidation } from "@/validations";

const PASSING_SCORE = 70;

export const gradeSubmissionAction = defineAction(
  "gradeSubmission",
  gradeSubmissionValidation,
  async ({ feedbackNotes, score, submissionId }) => {
    const scope = await requireSubmissionAccess(submissionId, {
      staff: true,
    });

    await database
      .update(labSubmission)
      .set({
        feedbackNotes: feedbackNotes ?? null,
        score,
        status: score >= PASSING_SCORE ? "passed" : "failed",
      })
      .where(eq(labSubmission.id, submissionId));

    revalidatePath(labPath(scope), "layout");
    return ok({ submissionId });
  },
);
