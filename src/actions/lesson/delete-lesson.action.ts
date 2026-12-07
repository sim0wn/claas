"use server";

import { and, eq, notExists } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLessonAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { lab, lesson } from "@/schema";
import { deleteLessonValidation } from "@/validations";

export const deleteLessonAction = defineAction(
  "deleteLesson",
  deleteLessonValidation,
  async ({ lessonId }) => {
    const { courseId, organizationId } = await requireLessonAccess(lessonId, {
      staff: true,
    });

    const [deleted] = await database
      .delete(lesson)
      .where(
        and(
          eq(lesson.id, lessonId),
          notExists(
            database
              .select({ id: lab.id })
              .from(lab)
              .where(eq(lab.lessonId, lesson.id)),
          ),
        ),
      )
      .returning();

    if (!deleted) {
      return fail(
        "Não é possível excluir um módulo que contém laboratórios. Remova os laboratórios antes de excluir o módulo.",
      );
    }

    revalidatePath(
      `/organizations/${organizationId}/courses/${courseId}`,
      "layout",
    );
    return ok({ lessonId });
  },
);
