import * as z from "zod";

/** Texto opcional de formulário: string vazia vira `undefined`. */
export const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

export const organizationIdField = z.uuid("Instituição inválida.");
export const courseIdField = z.uuid("Curso inválido.");
export const positiveInt = (message: string) =>
  z.coerce.number<string>().int(message).positive(message);
