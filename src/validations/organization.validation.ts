import * as z from "zod";

import { optionalText, organizationIdField } from "./common";

const organizationFields = {
  description: optionalText,
  maxConcurrentLabs: z.coerce
    .number<string>()
    .int("Informe um número inteiro.")
    .min(1, "O limite de laboratórios simultâneos deve ser de pelo menos 1."),
  monthlyBudget: z.coerce
    .number<string>()
    .int("Informe um valor inteiro.")
    .min(0, "O orçamento mensal não pode ser negativo."),
  name: z
    .string()
    .trim()
    .min(2, "O nome da instituição deve ter pelo menos 2 caracteres."),
};

export const createOrganizationValidation = z.object({
  ...organizationFields,
  maxConcurrentLabs: organizationFields.maxConcurrentLabs.default(20),
  monthlyBudget: organizationFields.monthlyBudget.default(1000),
  slug: z
    .string()
    .trim()
    .min(2, "O identificador deve ter pelo menos 2 caracteres.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export const updateOrganizationSettingsValidation = z.object({
  ...organizationFields,
  organizationId: organizationIdField,
  slug: z
    .string()
    .trim()
    .min(2, "O identificador deve ter pelo menos 2 caracteres."),
});
