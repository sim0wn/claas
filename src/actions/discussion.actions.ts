"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { unauthorized } from "next/navigation";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { discussionComment, discussionThread, member } from "@/schema";
import {
  createDiscussionCommentValidation,
  createDiscussionThreadValidation,
} from "@/validations";

export async function createDiscussionThreadAction(
  labIdInput: number,
  organizationId: string,
  courseId: string,
  lessonId: number,
  formData: FormData,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const currentMembers = await database
    .select()
    .from(member)
    .where(
      and(
        eq(member.userId, session.user.id),
        eq(member.organizationId, organizationId),
      ),
    );

  const currentMember = currentMembers[0];

  if (!currentMember) {
    return { error: "Você precisa ser um membro para publicar.", success: false };
  }

  const rawData = {
    content: formData.get("content"),
    labId: labIdInput,
    title: formData.get("title"),
  };

  const parsed = createDiscussionThreadValidation.safeParse(rawData);
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { content, labId, title } = parsed.data;

  const [newThread] = await database
    .insert(discussionThread)
    .values({
      content,
      labId,
      memberId: currentMember.id,
      title,
    })
    .returning();

  revalidatePath(
    `/organizations/${organizationId}/courses/${courseId}/lessons/${lessonId}/labs/${labId}`,
  );
  return {
    success: true,
    threadId: newThread.id,
  };
}

export async function createDiscussionCommentAction(
  threadIdInput: string,
  organizationId: string,
  courseId: string,
  lessonId: number,
  labId: number,
  formData: FormData,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const currentMembers = await database
    .select()
    .from(member)
    .where(
      and(
        eq(member.userId, session.user.id),
        eq(member.organizationId, organizationId),
      ),
    );

  const currentMember = currentMembers[0];

  if (!currentMember) {
    return { error: "Você precisa ser um membro para comentar.", success: false };
  }

  const rawData = {
    content: formData.get("content"),
    threadId: threadIdInput,
  };

  const parsed = createDiscussionCommentValidation.safeParse(rawData);
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { content, threadId } = parsed.data;

  await database.insert(discussionComment).values({
    content,
    memberId: currentMember.id,
    threadId,
  });

  revalidatePath(
    `/organizations/${organizationId}/courses/${courseId}/lessons/${lessonId}/labs/${labId}`,
  );
  return { success: true };
}
