"use server";

import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireCourseAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { lesson } from "@/schema";
import { createLessonValidation } from "@/validations";

export const createLessonAction = defineAction(
  "createLesson",
  createLessonValidation,
  async ({ courseId, description, orderIndex, title }) => {
    const { organizationId } = await requireCourseAccess(courseId, {
      staff: true,
    });

    const [created] = await database
      .insert(lesson)
      .values({ courseId, description, orderIndex, title })
      .returning();

    revalidatePath(`/organizations/${organizationId}/courses/${courseId}`);
    return ok({ lessonId: created.id });
  },
);
