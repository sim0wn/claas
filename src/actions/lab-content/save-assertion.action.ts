"use server";

import { and, eq } from "drizzle-orm";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { assertion } from "@/schema";
import { saveAssertionValidation } from "@/validations";

import { revalidateLab } from "./_shared";

export const saveAssertionAction = defineAction(
  "saveAssertion",
  saveAssertionValidation,
  async ({ id, labId, ...input }) => {
    const scope = await requireLabAccess(labId, { staff: true });
    const values = {
      ...input,
      expect: input.expect ?? null,
      expectedOutput: input.expectedOutput ?? null,
      labId,
    };

    if (id) {
      const [updated] = await database
        .update(assertion)
        .set(values)
        .where(and(eq(assertion.id, id), eq(assertion.labId, labId)))
        .returning();
      if (!updated) return fail("Teste não encontrado neste laboratório.");
    } else {
      await database.insert(assertion).values(values);
    }

    revalidateLab(scope);
    return ok({ labId });
  },
);
