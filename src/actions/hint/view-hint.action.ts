"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLabParticipation } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { labPath } from "@/lib/paths";
import { hint, hintView } from "@/schema";
import { viewHintValidation } from "@/validations";

export const viewHintAction = defineAction(
  "viewHint",
  viewHintValidation,
  async ({ hintId }) => {
    const [target] = await database
      .select({ labId: hint.labId })
      .from(hint)
      .where(eq(hint.id, hintId));
    if (!target) return fail("Dica não encontrada.");

    const scope = await requireLabParticipation(target.labId);
    // A equipe pode ler as dicas sem registrar visualização.
    if (scope.enrollmentId !== null) {
      await database
        .insert(hintView)
        .values({ enrollmentId: scope.enrollmentId, hintId })
        .onConflictDoNothing();
    }

    revalidatePath(labPath(scope, "hints"));
    return ok({ hintId });
  },
);
