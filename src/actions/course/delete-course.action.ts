"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireCourseAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { course } from "@/schema";
import { deleteCourseValidation } from "@/validations";

export const deleteCourseAction = defineAction(
  "deleteCourse",
  deleteCourseValidation,
  async ({ courseId }) => {
    const { organizationId } = await requireCourseAccess(courseId, {
      staff: true,
    });

    await database.delete(course).where(eq(course.id, courseId));

    revalidatePath(`/organizations/${organizationId}`, "layout");
    return ok({ courseId });
  },
);
