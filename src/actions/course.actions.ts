"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { course, lesson } from "@/schema";
import { createCourseValidation } from "@/validations";

export type CourseActionState = {
  courseId?: string;
  errors?: Record<string, string[]>;
  success?: boolean;
};

export type LessonActionState = {
  errors?: Record<string, string[]>;
  lessonId?: number;
  success?: boolean;
};

export async function createCourseAction(
  _prevState: CourseActionState,
  formData: FormData,
): Promise<CourseActionState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  const { role } = await auth.api.getActiveMemberRole({ headers });

  if (!organization) {
    return {
      errors: { form: ["Instituição não encontrada."] },
      success: false,
    };
  }

  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const rawData = {
    code: (formData.get("code") as string) || undefined,
    description: (formData.get("description") as string) || undefined,
    title: formData.get("title") as string,
  };

  const parsed = createCourseValidation.safeParse(rawData);
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { code, description, title } = parsed.data;

  try {
    const [newCourse] = await database
      .insert(course)
      .values({
        code,
        description,
        organizationId: organization.id,
        title,
      })
      .returning();

    revalidatePath(`/organizations/courses`);

    return {
      courseId: newCourse.id,
      success: true,
    };
  } catch (err: unknown) {
    return {
      errors: {
        form: [err instanceof Error ? err.message : "Erro ao criar curso."],
      },
      success: false,
    };
  }
}

export async function createLessonAction(
  arg1: FormData | LessonActionState | string,
  arg2?: FormData,
): Promise<LessonActionState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  const { role } = await auth.api.getActiveMemberRole({ headers });

  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  let formData: FormData;
  if (arg1 instanceof FormData) {
    formData = arg1;
  } else {
    formData = arg2 as FormData;
  }

  const parsed = z
    .object({
      courseId: z.string().uuid("ID do curso inválido."),
      description: z.string().optional(),
      orderIndex: z.coerce.number().min(0).default(0),
      organizationId: z.string().optional(),
      title: z
        .string()
        .min(2, "O título da lição deve ter pelo menos 2 caracteres."),
    })
    .safeParse({
      courseId: formData.get("courseId"),
      description: formData.get("description") || undefined,
      orderIndex: formData.get("orderIndex") || 0,
      organizationId: formData.get("organizationId") || undefined,
      title: formData.get("title"),
    });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { courseId, description, orderIndex, title } = parsed.data;
  const orgId = parsed.data.organizationId || organization?.id;

  const [newLesson] = await database
    .insert(lesson)
    .values({
      courseId,
      description,
      orderIndex,
      title,
    })
    .returning();

  if (orgId) {
    revalidatePath(`/organizations/${orgId}/courses/${courseId}`);
  }

  return {
    lessonId: newLesson.id,
    success: true,
  };
}

export async function deleteCourseAction(
  courseId: string,
): Promise<{ error?: string; success: boolean }> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (!organization) unauthorized();

  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const deletedCourse = await database
    .delete(course)
    .where(
      and(eq(course.id, courseId), eq(course.organizationId, organization.id)),
    )
    .returning();

  if (deletedCourse.length === 0) {
    return {
      error: "Curso não encontrado nesta organização.",
      success: false,
    };
  }

  revalidatePath("/organizations");
  revalidatePath("/organizations/courses");
  return { success: true };
}

export async function updateCourseAction(
  _prevState: CourseActionState,
  formData: FormData,
): Promise<CourseActionState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  const { role } = await auth.api.getActiveMemberRole({ headers });

  if (!organization) {
    return {
      errors: { form: ["Instituição não encontrada."] },
      success: false,
    };
  }

  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const parsed = createCourseValidation
    .extend({ courseId: z.uuid("ID do curso inválido.") })
    .safeParse({
      code: (formData.get("code") as string) || undefined,
      courseId: formData.get("courseId"),
      description: (formData.get("description") as string) || undefined,
      title: formData.get("title"),
    });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const [updatedCourse] = await database
    .update(course)
    .set({
      code: parsed.data.code,
      description: parsed.data.description,
      title: parsed.data.title,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(course.id, parsed.data.courseId),
        eq(course.organizationId, organization.id),
      ),
    )
    .returning();

  if (!updatedCourse) {
    return {
      errors: { form: ["Curso não encontrado nesta organização."] },
      success: false,
    };
  }

  revalidatePath("/organizations");
  revalidatePath("/organizations/courses");
  revalidatePath(`/organizations/courses/${updatedCourse.id}`);

  return {
    courseId: updatedCourse.id,
    success: true,
  };
}
