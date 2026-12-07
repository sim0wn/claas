"use server";

import { and, eq } from "drizzle-orm";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { hint } from "@/schema";
import { saveHintValidation } from "@/validations";

import { revalidateLab } from "./_shared";

export const saveHintAction = defineAction(
  "saveHint",
  saveHintValidation,
  async ({ id, labId, ...values }) => {
    const scope = await requireLabAccess(labId, { staff: true });

    if (id) {
      const [updated] = await database
        .update(hint)
        .set(values)
        .where(and(eq(hint.id, id), eq(hint.labId, labId)))
        .returning();
      if (!updated) return fail("Dica não encontrada neste laboratório.");
    } else {
      await database.insert(hint).values({ ...values, labId });
    }

    revalidateLab(scope);
    return ok({ labId });
  },
);
