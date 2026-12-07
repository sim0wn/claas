"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireCourseAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { enrollment, member } from "@/schema";
import { enrollStudentValidation } from "@/validations";

export const enrollStudentAction = defineAction(
  "enrollStudent",
  enrollStudentValidation,
  async ({ courseId, memberId }) => {
    const { organizationId } = await requireCourseAccess(courseId, {
      staff: true,
    });

    const [target] = await database
      .select({ id: member.id })
      .from(member)
      .where(
        and(eq(member.id, memberId), eq(member.organizationId, organizationId)),
      );
    if (!target) {
      return fail("Verifique os campos informados.", {
        memberId: ["O membro não pertence a esta instituição."],
      });
    }

    const [existing] = await database
      .select({ id: enrollment.id })
      .from(enrollment)
      .where(
        and(
          eq(enrollment.courseId, courseId),
          eq(enrollment.memberId, target.id),
        ),
      );
    if (existing) {
      return fail("Verifique os campos informados.", {
        memberId: ["O membro já está matriculado neste curso."],
      });
    }

    await database
      .insert(enrollment)
      .values({ courseId, memberId: target.id, status: "active" });

    revalidatePath(`/organizations/${organizationId}/courses/${courseId}`);
    return ok({ courseId });
  },
);
