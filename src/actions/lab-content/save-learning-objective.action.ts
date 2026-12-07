"use server";

import { and, eq } from "drizzle-orm";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { learningObjective } from "@/schema";
import { saveLearningObjectiveValidation } from "@/validations";

import { revalidateLab } from "./_shared";

export const saveLearningObjectiveAction = defineAction(
  "saveLearningObjective",
  saveLearningObjectiveValidation,
  async ({ id, labId, ...values }) => {
    const scope = await requireLabAccess(labId, { staff: true });

    if (id) {
      const [updated] = await database
        .update(learningObjective)
        .set(values)
        .where(
          and(eq(learningObjective.id, id), eq(learningObjective.labId, labId)),
        )
        .returning();
      if (!updated) return fail("Objetivo não encontrado neste laboratório.");
    } else {
      await database.insert(learningObjective).values({ ...values, labId });
    }

    revalidateLab(scope);
    return ok({ labId });
  },
);
