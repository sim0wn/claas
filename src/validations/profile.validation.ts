import * as z from "zod";

export const updateProfileValidation = z.object({
  image: z
    .union([z.url("Informe uma URL válida."), z.literal("")])
    .refine((value) => {
      if (!value) return true;
      const protocol = new URL(value).protocol;
      return protocol === "http:" || protocol === "https:";
    }, "A URL deve usar http ou https.")
    .transform((value) => value || null),
  name: z
    .string()
    .trim()
    .min(1, "Informe seu nome.")
    .max(120, "O nome deve ter no máximo 120 caracteres."),
});

export const revokeSessionValidation = z.object({
  sessionId: z.uuid("Sessão inválida."),
});
