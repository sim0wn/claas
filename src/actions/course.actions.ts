"use server";

import { and, eq, notExists } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { course, lab, lesson } from "@/schema";
import {
  createCourseValidation,
  createLessonActionValidation,
  deleteLessonValidation,
  updateLessonValidation,
} from "@/validations";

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
  const organization = await getStaffOrganization();

  const formData = arg1 instanceof FormData ? arg1 : arg2;
  if (!formData) {
    return {
      errors: { form: ["Dados do módulo inválidos."] },
      success: false,
    };
  }

  const parsed = createLessonActionValidation.safeParse({
    courseId: formData.get("courseId"),
    description: formData.get("description") || undefined,
    orderIndex: formData.get("orderIndex") || 0,
    title: formData.get("title"),
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  if (!organization) {
    return {
      errors: { form: ["Instituição não encontrada."] },
      success: false,
    };
  }

  const { courseId, description, orderIndex, title } = parsed.data;
  const [authorizedCourse] = await database
    .select({ id: course.id })
    .from(course)
    .where(
      and(eq(course.id, courseId), eq(course.organizationId, organization.id)),
    );

  if (!authorizedCourse) {
    return {
      errors: { form: ["Curso não encontrado nesta instituição."] },
      success: false,
    };
  }

  const [newLesson] = await database
    .insert(lesson)
    .values({
      courseId,
      description,
      orderIndex,
      title,
    })
    .returning();

  revalidatePath(`/organizations/courses/${courseId}`);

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

export async function deleteLessonAction(
  lessonId: number,
  courseId: string,
): Promise<{ error?: string; success: boolean }> {
  const organization = await getStaffOrganization();
  if (!organization) {
    return { error: "Instituição não encontrada.", success: false };
  }

  const parsed = deleteLessonValidation.safeParse({ courseId, lessonId });

  if (!parsed.success) {
    return { error: "Dados do módulo inválidos.", success: false };
  }

  const { courseId: validatedCourseId, lessonId: validatedLessonId } =
    parsed.data;
  const [authorizedCourse] = await database
    .select({ id: course.id })
    .from(course)
    .where(
      and(
        eq(course.id, validatedCourseId),
        eq(course.organizationId, organization.id),
      ),
    );

  if (!authorizedCourse) {
    return {
      error: "Curso não encontrado nesta instituição.",
      success: false,
    };
  }

  const [deletedLesson] = await database
    .delete(lesson)
    .where(
      and(
        eq(lesson.id, validatedLessonId),
        eq(lesson.courseId, validatedCourseId),
        notExists(
          database
            .select({ id: lab.id })
            .from(lab)
            .where(eq(lab.lessonId, lesson.id)),
        ),
      ),
    )
    .returning();

  if (!deletedLesson) {
    const [existingLesson] = await database
      .select({ id: lesson.id })
      .from(lesson)
      .innerJoin(course, eq(course.id, lesson.courseId))
      .where(
        and(
          eq(lesson.id, validatedLessonId),
          eq(lesson.courseId, validatedCourseId),
          eq(course.organizationId, organization.id),
        ),
      );

    return {
      error: existingLesson
        ? "Não é possível excluir um módulo que contém laboratórios. Remova os laboratórios antes de excluir o módulo."
        : "Módulo não encontrado neste curso.",
      success: false,
    };
  }

  revalidatePath(`/organizations/courses/${validatedCourseId}`);
  revalidatePath(
    `/organizations/courses/${validatedCourseId}/lessons/${validatedLessonId}`,
  );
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

export async function updateLessonAction(
  _prevState: LessonActionState,
  formData: FormData,
): Promise<LessonActionState> {
  const organization = await getStaffOrganization();
  if (!organization) {
    return {
      errors: { form: ["Instituição não encontrada."] },
      success: false,
    };
  }

  const parsed = updateLessonValidation.safeParse({
    courseId: formData.get("courseId"),
    description: formData.get("description") || undefined,
    lessonId: formData.get("lessonId"),
    orderIndex: formData.get("orderIndex") || 0,
    title: formData.get("title"),
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { courseId, description, lessonId, orderIndex, title } = parsed.data;
  const [authorizedCourse] = await database
    .select({ id: course.id })
    .from(course)
    .where(
      and(eq(course.id, courseId), eq(course.organizationId, organization.id)),
    );

  if (!authorizedCourse) {
    return {
      errors: { form: ["Curso não encontrado nesta instituição."] },
      success: false,
    };
  }

  const [updatedLesson] = await database
    .update(lesson)
    .set({
      description: description ?? null,
      orderIndex,
      title,
      updatedAt: new Date(),
    })
    .where(and(eq(lesson.id, lessonId), eq(lesson.courseId, courseId)))
    .returning();

  if (!updatedLesson) {
    return {
      errors: { form: ["Módulo não encontrado neste curso."] },
      success: false,
    };
  }

  revalidatePath(`/organizations/courses/${courseId}`);
  revalidatePath(
    `/organizations/courses/${courseId}/lessons/${updatedLesson.id}`,
  );

  return {
    lessonId: updatedLesson.id,
    success: true,
  };
}

async function getStaffOrganization() {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  return auth.api.getOrganization({ headers });
}
