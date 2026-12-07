"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireLessonAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { lesson } from "@/schema";
import { updateLessonValidation } from "@/validations";

export const updateLessonAction = defineAction(
  "updateLesson",
  updateLessonValidation,
  async ({ description, lessonId, orderIndex, title }) => {
    const { courseId, organizationId } = await requireLessonAccess(lessonId, {
      staff: true,
    });

    await database
      .update(lesson)
      .set({ description: description ?? null, orderIndex, title })
      .where(eq(lesson.id, lessonId));

    revalidatePath(
      `/organizations/${organizationId}/courses/${courseId}`,
      "layout",
    );
    return ok({ lessonId });
  },
);
