import * as z from "zod";

export const createOrganizationValidation = z.object({
  description: z.string().optional(),
  maxConcurrentLabs: z.coerce.number().min(1, "Max concurrent labs must be at least 1.").default(20),
  monthlyBudget: z.coerce.number().min(0, "Monthly budget must be positive.").default(1000),
  name: z.string().min(2, "Organization name must be at least 2 characters."),
  slug: z.string().min(2, "Slug must be at least 2 characters.").optional(),
});

export const updateBudgetValidation = z.object({
  maxConcurrentLabs: z.coerce.number().min(1, "Max concurrent labs must be at least 1."),
  monthlyBudget: z.coerce.number().min(0, "Monthly budget must be positive."),
});

export const updateOrganizationSettingsValidation = z.object({
  description: z.string().trim().optional(),
  maxConcurrentLabs: z.coerce
    .number()
    .int()
    .min(1, "Max concurrent labs must be at least 1."),
  monthlyBudget: z.coerce
    .number()
    .int()
    .min(0, "Monthly budget must be positive."),
  name: z.string().trim().min(2, "Organization name must be at least 2 characters."),
  slug: z.string().trim().min(2, "Slug must be at least 2 characters."),
});
