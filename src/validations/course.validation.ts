import * as z from "zod";

import {
  courseIdField,
  optionalText,
  organizationIdField,
  positiveInt,
} from "./common";

export const createCourseValidation = z.object({
  code: optionalText,
  description: optionalText,
  organizationId: organizationIdField,
  title: z
    .string()
    .trim()
    .min(2, "O título do curso deve ter pelo menos 2 caracteres."),
});

export const updateCourseValidation = createCourseValidation
  .omit({ organizationId: true })
  .extend({ courseId: courseIdField });

export const deleteCourseValidation = z.object({ courseId: courseIdField });

export const createLessonValidation = z.object({
  courseId: courseIdField,
  description: optionalText,
  orderIndex: z.coerce
    .number<string>()
    .int("A ordem deve ser um número inteiro.")
    .min(0, "A ordem não pode ser negativa.")
    .default(0),
  title: z
    .string()
    .trim()
    .min(2, "O título do módulo deve ter pelo menos 2 caracteres."),
});

export const updateLessonValidation = createLessonValidation
  .omit({ courseId: true })
  .extend({ lessonId: positiveInt("Módulo inválido.") });

export const deleteLessonValidation = z.object({
  lessonId: positiveInt("Módulo inválido."),
});

export const enrollStudentValidation = z.object({
  courseId: courseIdField,
  memberId: z.uuid("Selecione um membro válido."),
});

export const unenrollStudentValidation = z.object({
  enrollmentId: positiveInt("Matrícula inválida."),
});
