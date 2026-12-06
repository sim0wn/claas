import * as z from "zod";

export const createCourseValidation = z.object({
  code: z.string().optional(),
  description: z.string().optional(),
  title: z
    .string()
    .min(2, "O título do curso deve ter pelo menos 2 caracteres."),
});

export const enrollStudentValidation = z.object({
  courseId: z.uuid("Selecione um curso válido."),
  memberId: z.uuid("Selecione um membro válido."),
});

export const createLessonValidation = z.object({
  description: z.string().optional(),
  orderIndex: z.coerce.number().int().min(0).default(0),
  title: z
    .string()
    .min(2, "O título da lição deve ter pelo menos 2 caracteres."),
});

export const createLessonActionValidation = createLessonValidation.extend({
  courseId: z.uuid("ID do curso inválido."),
});

export const updateLessonValidation = createLessonActionValidation.extend({
  lessonId: z.coerce.number().int().positive("ID do módulo inválido."),
});

export const deleteLessonValidation = z.object({
  courseId: z.uuid("ID do curso inválido."),
  lessonId: z.number().int().positive("ID do módulo inválido."),
});
