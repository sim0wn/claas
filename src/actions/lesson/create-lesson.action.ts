"use server";
import { eq, max } from "drizzle-orm";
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
  async ({ courseId, description, title }) => {
    const { organizationId } = await requireCourseAccess(courseId, {
      staff: true,
    });

    const [{ last }] = await database
      .select({ last: max(lesson.orderIndex) })
      .from(lesson)
      .where(eq(lesson.courseId, courseId));

    const [created] = await database
      .insert(lesson)
      .values({ courseId, description, orderIndex: (last ?? 0) + 1, title })
      .returning();

    revalidatePath(`/organizations/${organizationId}/courses/${courseId}`);
    return ok({ lessonId: created.id });
  },
);
