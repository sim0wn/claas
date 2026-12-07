"use server";

import { eq } from "drizzle-orm";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { learningObjective } from "@/schema";
import { deleteLabContentValidation } from "@/validations";

import { revalidateLab } from "./_shared";

export const deleteLearningObjectiveAction = defineAction(
  "deleteLearningObjective",
  deleteLabContentValidation,
  async ({ id }) => {
    const [item] = await database
      .select({ labId: learningObjective.labId })
      .from(learningObjective)
      .where(eq(learningObjective.id, id));
    if (!item) return fail("Objetivo não encontrado.");

    const scope = await requireLabAccess(item.labId, { staff: true });
    await database
      .delete(learningObjective)
      .where(eq(learningObjective.id, id));

    revalidateLab(scope);
    return ok({ id });
  },
);
