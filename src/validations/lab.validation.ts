import * as z from "zod";

export const submitLabValidation = z.object({
  labId: z.coerce.number(),
  reflectionNotes: z
    .string()
    .min(5, "Please provide reflection notes of at least 5 characters."),
});

export const gradeSubmissionValidation = z.object({
  feedbackNotes: z.string().optional(),
  score: z.coerce
    .number()
    .min(0, "Score cannot be negative.")
    .max(100, "Score cannot exceed 100."),
  submissionId: z.string().uuid("Invalid submission ID."),
});
