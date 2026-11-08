import * as z from "zod";

export const createOrganizationValidation = z.object({
  name: z.string().min(2, "Organization name must be at least 2 characters."),
  description: z.string().optional(),
  slug: z.string().min(2, "Slug must be at least 2 characters.").optional(),
  monthlyBudget: z.coerce.number().min(0, "Monthly budget must be positive.").default(1000),
  maxConcurrentLabs: z.coerce.number().min(1, "Max concurrent labs must be at least 1.").default(20),
});

export const updateBudgetValidation = z.object({
  monthlyBudget: z.coerce.number().min(0, "Monthly budget must be positive."),
  maxConcurrentLabs: z.coerce.number().min(1, "Max concurrent labs must be at least 1."),
});
