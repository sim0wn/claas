"use server";

import { eq } from "drizzle-orm";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { hint } from "@/schema";
import { deleteLabContentValidation } from "@/validations";

import { revalidateLab } from "./_shared";

export const deleteHintAction = defineAction(
  "deleteHint",
  deleteLabContentValidation,
  async ({ id }) => {
    const [item] = await database
      .select({ labId: hint.labId })
      .from(hint)
      .where(eq(hint.id, id));
    if (!item) return fail("Dica não encontrado.");

    const scope = await requireLabAccess(item.labId, { staff: true });
    await database.delete(hint).where(eq(hint.id, id));

    revalidateLab(scope);
    return ok({ id });
  },
);
