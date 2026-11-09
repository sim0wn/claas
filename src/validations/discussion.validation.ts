import * as z from "zod";

export const createDiscussionThreadValidation = z.object({
  content: z.string().min(5, "Content must be at least 5 characters."),
  labId: z.coerce.number(),
  title: z.string().min(3, "Title must be at least 3 characters."),
});

export const createDiscussionCommentValidation = z.object({
  content: z.string().min(2, "Comment must be at least 2 characters."),
  threadId: z.string().uuid("Invalid thread ID."),
});
