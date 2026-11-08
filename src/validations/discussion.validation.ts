import * as z from "zod";

export const createDiscussionThreadValidation = z.object({
  labId: z.coerce.number(),
  title: z.string().min(3, "Title must be at least 3 characters."),
  content: z.string().min(5, "Content must be at least 5 characters."),
});

export const createDiscussionCommentValidation = z.object({
  threadId: z.string().uuid("Invalid thread ID."),
  content: z.string().min(2, "Comment must be at least 2 characters."),
});
