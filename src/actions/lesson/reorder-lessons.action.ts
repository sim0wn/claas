"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireCourseAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { hasSameIds, persistOrder } from "@/lib/ordering";
import { coursePath } from "@/lib/paths";
import { lesson } from "@/schema";
import { reorderLessonsValidation } from "@/validations";

export const reorderLessonsAction = defineAction(
  "reorderLessons",
  reorderLessonsValidation,
  async ({ courseId, lessonIds }) => {
    const scope = await requireCourseAccess(courseId, { staff: true });

    const current = await database
      .select({ id: lesson.id })
      .from(lesson)
      .where(eq(lesson.courseId, courseId));
    if (
      !hasSameIds(
        current.map(({ id }) => id),
        lessonIds,
      )
    ) {
      return fail(
        "A lista de lições mudou. Atualize a página e tente de novo.",
      );
    }

    await persistOrder(lesson, lesson.id, lessonIds);

    revalidatePath(coursePath(scope), "layout");
    return ok({ courseId });
  },
);
