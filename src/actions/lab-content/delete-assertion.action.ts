"use server";

import { eq } from "drizzle-orm";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { assertion } from "@/schema";
import { deleteLabContentValidation } from "@/validations";

import { revalidateLab } from "./_shared";

export const deleteAssertionAction = defineAction(
  "deleteAssertion",
  deleteLabContentValidation,
  async ({ id }) => {
    const [item] = await database
      .select({ labId: assertion.labId })
      .from(assertion)
      .where(eq(assertion.id, id));
    if (!item) return fail("Teste não encontrado.");

    const scope = await requireLabAccess(item.labId, { staff: true });
    await database.delete(assertion).where(eq(assertion.id, id));

    revalidateLab(scope);
    return ok({ id });
  },
);
