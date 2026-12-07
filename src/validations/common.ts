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

/** Lista ordenada de ids inteiros enviada como chaves repetidas do FormData. */
export const idList = (message: string) =>
  z.preprocess(
    (value) =>
      value === undefined ? [] : Array.isArray(value) ? value : [value],
    z.array(positiveInt(message)).min(1, message),
  );
