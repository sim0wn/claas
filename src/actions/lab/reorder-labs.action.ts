"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLessonAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { hasSameIds, persistOrder } from "@/lib/ordering";
import { lessonPath } from "@/lib/paths";
import { lab } from "@/schema";
import { reorderLabsValidation } from "@/validations";

export const reorderLabsAction = defineAction(
  "reorderLabs",
  reorderLabsValidation,
  async ({ labIds, lessonId }) => {
    const scope = await requireLessonAccess(lessonId, { staff: true });

    const current = await database
      .select({ id: lab.id })
      .from(lab)
      .where(eq(lab.lessonId, lessonId));
    if (
      !hasSameIds(
        current.map(({ id }) => id),
        labIds,
      )
    ) {
      return fail(
        "A lista de laboratórios mudou. Atualize a página e tente de novo.",
      );
    }

    await persistOrder(lab, lab.id, labIds);

    revalidatePath(lessonPath(scope), "layout");
    return ok({ lessonId });
  },
);
