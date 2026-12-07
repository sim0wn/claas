"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";

import { ok } from "@/lib/action-result";
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { course, enrollment } from "@/schema";
import { unenrollStudentValidation } from "@/validations";

export const unenrollStudentAction = defineAction(
  "unenrollStudent",
  unenrollStudentValidation,
  async ({ enrollmentId }) => {
    const [target] = await database
      .select({
        courseId: enrollment.courseId,
        organizationId: course.organizationId,
      })
      .from(enrollment)
      .innerJoin(course, eq(course.id, enrollment.courseId))
      .where(eq(enrollment.id, enrollmentId));
    if (!target) notFound();

    await requireMembership(target.organizationId, true);
    await database.delete(enrollment).where(eq(enrollment.id, enrollmentId));

    revalidatePath(
      `/organizations/${target.organizationId}/courses/${target.courseId}`,
    );
    return ok({ enrollmentId });
  },
);
