import * as z from "zod";

export const signInValidation = z.object({
  email: z.email("Informe um endereço de e-mail válido."),
});
