"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireCourseAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { collectLabBlobs, purgeLabBlobs } from "@/lib/lab/sync-files";
import { course, lab, lesson } from "@/schema";
import { deleteCourseValidation } from "@/validations";

export const deleteCourseAction = defineAction(
  "deleteCourse",
  deleteCourseValidation,
  async ({ courseId }) => {
    const { organizationId } = await requireCourseAccess(courseId, {
      staff: true,
    });

    const courseLabs = await database
      .select({ id: lab.id })
      .from(lab)
      .innerJoin(lesson, eq(lesson.id, lab.lessonId))
      .where(eq(lesson.courseId, courseId));
    const blobs = await collectLabBlobs(courseLabs.map(({ id }) => id));

    await database.delete(course).where(eq(course.id, courseId));
    await purgeLabBlobs(blobs);

    revalidatePath(`/organizations/${organizationId}`, "layout");
    return ok({ courseId });
  },
);
