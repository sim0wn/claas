"use server";

import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLabParticipation } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { labPath } from "@/lib/paths";
import { discussionThread } from "@/schema";
import { createDiscussionThreadValidation } from "@/validations";

export const createDiscussionThreadAction = defineAction(
  "createDiscussionThread",
  createDiscussionThreadValidation,
  async ({ content, labId, title }) => {
    const scope = await requireLabParticipation(labId);
    if (!scope.member)
      return fail("Apenas membros da instituição podem publicar.");

    const [thread] = await database
      .insert(discussionThread)
      .values({ content, labId, memberId: scope.member.id, title })
      .returning();

    revalidatePath(labPath(scope, "forum"));
    return ok({ threadId: thread.id });
  },
);
