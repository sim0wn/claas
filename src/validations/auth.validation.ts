import * as z from "zod";

/** Somente caminhos internos (`/x`): rejeita `//host`, `https://…` e barras invertidas. */
export const internalPath = z
  .string()
  .regex(/^\/(?![/\\])[^\s\\]*$/, "Destino inválido.");

/** Caminho interno opcional; valores inválidos são descartados em vez de falhar. */
export const optionalInternalPath = z
  .string()
  .optional()
  .transform((value) =>
    value && internalPath.safeParse(value).success ? value : undefined,
  );

export const signInValidation = z.object({
  callbackURL: optionalInternalPath,
  email: z.email("Informe um endereço de e-mail válido."),
});
