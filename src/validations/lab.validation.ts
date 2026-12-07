import * as z from "zod";

import {
  LAB_FILE_KINDS,
  LAB_FILE_LIMITS,
  validateLabFiles,
} from "@/lib/lab/files";

import { idList, optionalText, positiveInt } from "./common";

const labId = positiveInt("Laboratório inválido.");
const itemId = positiveInt("Item inválido.");
const optionalId = (message: string) =>
  z
    .union([z.literal("").transform(() => undefined), positiveInt(message)])
    .optional();

/** Arquivos de inicialização enviados pelo formulário como JSON em um único campo. */
const labFilesField = z
  .string()
  .optional()
  .transform((raw, context) => {
    // Ausente = não alterar os arquivos existentes.
    if (raw === undefined) return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      context.addIssue({
        code: "custom",
        message: "Arquivos de inicialização inválidos.",
      });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(
        z.object({
          content: z.string(),
          kind: z.enum(LAB_FILE_KINDS, "Tipo de arquivo inválido."),
          name: z.string().trim(),
        }),
      )
      .optional(),
  )
  .superRefine((files, context) => {
    if (!files) return;
    const { byIndex, list } = validateLabFiles(files);
    for (const message of list) context.addIssue({ code: "custom", message });
    for (const [index, message] of byIndex) {
      const label = files[index].name || `Arquivo ${index + 1}`;
      context.addIssue({ code: "custom", message: `${label}: ${message}` });
    }
  });

export const saveLabValidation = z
  .object({
    blueprint: z
      .string()
      .max(LAB_FILE_LIMITS.blueprintBytes, "O blueprint é grande demais.")
      .optional(),
    cloudCredentialId: z.uuid("Selecione uma credencial de nuvem."),
    description: optionalText,
    difficulty: z.enum(["guided", "standard", "challenge"]).default("standard"),
    estimatedHourlyCost: z.coerce
      .number<string>()
      .min(0, "O custo por hora deve ser positivo.")
      .default(25),
    files: labFilesField,
    /** Checkbox: desmarcado não envia o campo. */
    isShared: z
      .string()
      .optional()
      .transform((value) => value === "true"),
    labId: optionalId("Laboratório inválido."),
    lessonId: optionalId("Lição inválida."),
    title: z
      .string()
      .trim()
      .min(2, "O título do laboratório deve ter pelo menos 2 caracteres."),
    ttlMinutes: z.coerce
      .number<string>()
      .min(5, "O tempo de vida deve ser de pelo menos 5 minutos.")
      .default(120),
  })
  .refine(
    (value) => value.labId !== undefined || value.lessonId !== undefined,
    {
      message: "Informe a lição do laboratório.",
      path: ["lessonId"],
    },
  );

export const reorderLabsValidation = z.object({
  labIds: idList("Ordem inválida."),
  lessonId: positiveInt("Lição inválida."),
});

export const deleteLabValidation = z.object({ labId });

export const submitLabValidation = z.object({
  labId,
  reflectionNotes: z
    .string()
    .trim()
    .min(5, "Escreva uma reflexão com pelo menos 5 caracteres."),
});

export const gradeSubmissionValidation = z.object({
  feedbackNotes: optionalText,
  score: z.coerce
    .number<string>()
    .min(0, "A nota não pode ser negativa.")
    .max(100, "A nota não pode ser maior que 100."),
  submissionId: z.uuid("Entrega inválida."),
});

export const viewHintValidation = z.object({
  hintId: positiveInt("Dica inválida."),
});

export const saveAssertionValidation = z.object({
  command: z.string().trim().min(1, "O comando é obrigatório."),
  expect: optionalText,
  expectedOutput: optionalText,
  id: optionalId("Teste inválido."),
  labId,
  name: z.string().trim().min(1, "O nome é obrigatório."),
  points: z.coerce.number<string>().int().min(0).max(100),
});

export const saveHintValidation = z.object({
  content: z.string().trim().min(1, "O conteúdo da dica é obrigatório."),
  id: optionalId("Dica inválida."),
  labId,
  tier: z.coerce.number<string>().int().min(1).max(3),
  title: z.string().trim().min(1, "O título da dica é obrigatório."),
});

export const saveLearningObjectiveValidation = z.object({
  description: z.string().trim().min(1, "A descrição é obrigatória."),
  id: optionalId("Objetivo inválido."),
  labId,
  orderIndex: z.coerce.number<string>().int().min(0).default(0),
});

export const deleteLabContentValidation = z.object({ id: itemId });
