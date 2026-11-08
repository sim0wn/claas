"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, notFound, unauthorized } from "next/navigation";

import { auth, database } from "@/lib";
import { course as courseTable, enrollment as enrollmentTable } from "@/schema";
import { enrollStudentValidation } from "@/validations";

export type EnrollmentActionState = {
  errors?: Record<string, string[]>;
  success?: boolean;
};

export async function enrollStudentAction(
  _previousState: EnrollmentActionState,
  formData: FormData,
): Promise<EnrollmentActionState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) notFound();

  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const parsed = enrollStudentValidation.safeParse({
    courseId: formData.get("courseId"),
    memberId: formData.get("memberId"),
  });
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { courseId, memberId } = parsed.data;
  const [course] = await database
    .select()
    .from(courseTable)
    .where(
      and(
        eq(courseTable.id, courseId),
        eq(courseTable.organizationId, organization.id),
      ),
    );

  if (!course) notFound();

  const { members } = await auth.api.listMembers({
    headers,
    query: {
      filterField: "id",
      filterOperator: "eq",
      filterValue: memberId,
      limit: 1,
      organizationId: organization.id,
    },
  });

  const member = members?.[0];
  if (!member) {
    return {
      errors: { memberId: ["O membro não pertence a esta instituição."] },
      success: false,
    };
  }

  const existing = await database
    .select()
    .from(enrollmentTable)
    .where(
      and(
        eq(enrollmentTable.courseId, course.id),
        eq(enrollmentTable.memberId, member.id),
      ),
    );

  if (existing.length > 0) {
    return {
      errors: { memberId: ["O membro já está matriculado neste curso."] },
      success: false,
    };
  }

  await database.insert(enrollmentTable).values({
    courseId: course.id,
    memberId: member.id,
    status: "active",
  });

  revalidatePath(`/organizations/${organization.id}/courses/${course.id}`);
  return { success: true };
}
