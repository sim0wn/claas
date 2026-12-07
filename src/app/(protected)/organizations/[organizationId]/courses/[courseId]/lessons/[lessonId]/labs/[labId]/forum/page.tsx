import { asc, desc, eq } from "drizzle-orm";

import {
  Avatar,
  AvatarFallback,
  Bubble,
  BubbleContent,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Message,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
} from "@/components/ui";
import { requireLabRoute } from "@/lib/authorization";
import { database } from "@/lib/database";
import {
  discussionComment as discussionCommentTable,
  discussionThread as discussionThreadTable,
  member as memberTable,
  user as userTable,
} from "@/schema";

import { NewThreadForm } from "../_components/new-thread-form";
import { ReplyForm } from "../_components/reply-form";

export default async function ForumPage({
  params,
}: PageProps<"/organizations/[organizationId]/courses/[courseId]/lessons/[lessonId]/labs/[labId]/forum">) {
  const { courseId, labId, lessonId, organizationId } = await params;
  const { labId: lab } = await requireLabRoute(
    organizationId,
    courseId,
    lessonId,
    labId,
  );

  const discussionThreads = await database
    .select()
    .from(discussionThreadTable)
    .innerJoin(memberTable, eq(memberTable.id, discussionThreadTable.memberId))
    .innerJoin(userTable, eq(userTable.id, memberTable.userId))
    .where(eq(discussionThreadTable.labId, lab))
    .orderBy(desc(discussionThreadTable.createdAt));

  const commentRows = await database
    .select()
    .from(discussionCommentTable)
    .innerJoin(
      discussionThreadTable,
      eq(discussionThreadTable.id, discussionCommentTable.threadId),
    )
    .innerJoin(memberTable, eq(memberTable.id, discussionCommentTable.memberId))
    .innerJoin(userTable, eq(userTable.id, memberTable.userId))
    .where(eq(discussionThreadTable.labId, lab))
    .orderBy(asc(discussionCommentTable.createdAt));
  const commentsByThread = Map.groupBy(
    commentRows,
    (row) => row.DiscussionComment.threadId,
  );

  return (
    <div className="space-y-6">
      <NewThreadForm labId={lab} />

      {/* Lista de Tópicos */}
      <div className="space-y-4">
        {discussionThreads.length === 0 ? (
          <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
            Nenhuma dúvida postada para este laboratório ainda. Seja o primeiro
            a iniciar uma discussão!
          </div>
        ) : (
          discussionThreads.map(({ DiscussionThread, Member, User }) => (
            <Card key={DiscussionThread.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-7">
                      <AvatarFallback className="text-xs font-semibold">
                        {User.fullName?.substring(0, 2) || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold leading-none">
                        {User.fullName}
                      </p>
                      <span className="text-[11px] text-muted-foreground">
                        {DiscussionThread.createdAt.toLocaleString("pt-BR")} ·{" "}
                        {Member.role === "admin" || Member.role === "owner"
                          ? "Professor"
                          : "Aluno"}
                      </span>
                    </div>
                  </div>
                </div>
                <CardTitle className="text-base mt-2">
                  {DiscussionThread.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                  {DiscussionThread.content}
                </p>

                {/* Respostas */}
                {(() => {
                  const comments =
                    commentsByThread.get(DiscussionThread.id) ?? [];
                  if (comments.length === 0) return null;
                  return (
                    <div className="space-y-3 rounded-lg border bg-muted/40 p-3.5">
                      <h5 className="text-xs font-semibold text-muted-foreground">
                        Respostas ({comments.length})
                      </h5>
                      <MessageGroup>
                        {comments.map(({ DiscussionComment, User }) => (
                          <Message key={DiscussionComment.id}>
                            <MessageContent>
                              <MessageHeader>{User.fullName}</MessageHeader>
                              <Bubble>
                                <BubbleContent>
                                  {DiscussionComment.content}
                                </BubbleContent>
                              </Bubble>
                              <MessageFooter>
                                {DiscussionComment.createdAt.toLocaleTimeString(
                                  "pt-BR",
                                )}
                              </MessageFooter>
                            </MessageContent>
                          </Message>
                        ))}
                      </MessageGroup>
                    </div>
                  );
                })()}
              </CardContent>
              <CardFooter>
                <ReplyForm threadId={DiscussionThread.id} />
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
