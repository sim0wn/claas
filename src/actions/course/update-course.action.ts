"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireCourseAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { course } from "@/schema";
import { updateCourseValidation } from "@/validations";

export const updateCourseAction = defineAction(
  "updateCourse",
  updateCourseValidation,
  async ({ code, courseId, description, title }) => {
    const { organizationId } = await requireCourseAccess(courseId, {
      staff: true,
    });

    const [updated] = await database
      .update(course)
      .set({ code: code ?? null, description: description ?? null, title })
      .where(eq(course.id, courseId))
      .returning({ id: course.id });
    if (!updated) return fail("Curso não encontrado.");

    revalidatePath(`/organizations/${organizationId}`, "layout");
    return ok({ courseId: updated.id });
  },
);
