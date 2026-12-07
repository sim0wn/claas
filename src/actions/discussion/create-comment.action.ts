"use server";

import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import {
  requireLabParticipation,
  requireThreadAccess,
} from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { labPath } from "@/lib/paths";
import { discussionComment } from "@/schema";
import { createDiscussionCommentValidation } from "@/validations";

export const createDiscussionCommentAction = defineAction(
  "createDiscussionComment",
  createDiscussionCommentValidation,
  async ({ content, threadId }) => {
    const { labId } = await requireThreadAccess(threadId);
    const scope = await requireLabParticipation(labId);
    if (!scope.member)
      return fail("Apenas membros da instituição podem comentar.");

    await database
      .insert(discussionComment)
      .values({ content, memberId: scope.member.id, threadId });

    revalidatePath(labPath(scope, "forum"));
    return ok({ threadId });
  },
);
