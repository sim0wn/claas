import * as z from "zod";

import { positiveInt } from "./common";

export const createDiscussionThreadValidation = z.object({
  content: z
    .string()
    .trim()
    .min(5, "O conteúdo deve ter pelo menos 5 caracteres."),
  labId: positiveInt("Laboratório inválido."),
  title: z.string().trim().min(3, "O título deve ter pelo menos 3 caracteres."),
});

export const createDiscussionCommentValidation = z.object({
  content: z
    .string()
    .trim()
    .min(2, "O comentário deve ter pelo menos 2 caracteres."),
  threadId: z.uuid("Tópico inválido."),
});
