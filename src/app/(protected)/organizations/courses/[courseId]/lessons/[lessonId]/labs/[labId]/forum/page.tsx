import { eq } from "drizzle-orm";
import { MessageSquarePlus, Send } from "lucide-react";
import * as z from "zod";

import {
  Avatar,
  AvatarFallback,
  Bubble,
  BubbleContent,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  Message,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
  Textarea,
} from "@/components/ui";
import { database } from "@/lib";
import {
  discussionComment as discussionCommentTable,
  discussionThread,
  discussionThread as discussionThreadTable,
  member as memberTable,
  user as userTable,
} from "@/schema";

export default async function ForumPage({
  params,
}: {
  params: Promise<{ labId: string }>;
}) {
  const awaitedParams = await params;
  const { labId } = z
    .object({ labId: z.string().transform(Number) })
    .parse(awaitedParams);
  const discussionThreads = await database
    .select()
    .from(discussionThreadTable)
    .innerJoin(memberTable, eq(memberTable.id, discussionThreadTable.memberId))
    .innerJoin(userTable, eq(userTable.id, memberTable.userId))
    .where(eq(discussionThreadTable.labId, labId));
  const getCommentsForThread = async ({
    thread,
  }: {
    thread: typeof discussionThread.$inferSelect;
  }) => {
    const d = await database
      .select()
      .from(discussionCommentTable)
      .innerJoin(
        discussionThreadTable,
        eq(discussionThreadTable.id, discussionCommentTable.threadId),
      )
      .innerJoin(
        memberTable,
        eq(memberTable.id, discussionCommentTable.memberId),
      )
      .innerJoin(userTable, eq(userTable.id, memberTable.userId))
      .where(eq(discussionThreadTable.id, thread.id));
    return d;
  };
  return (
    <div className="space-y-6">
      {/* Card de Criação de Tópico */}
      <form>
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquarePlus className="size-4 text-primary" /> Tirar uma
              Dúvida ou Compartilhar Feedback
            </CardTitle>
            <CardDescription>
              Discuta problemas, solicite orientação aos professores ou colabore
              com os colegas neste laboratório.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field>
              {/* <Input */}
              {/*   onChange={(e) => setNewTitle(e.target.value)} */}
              {/*   placeholder="Assunto ou resumo da sua dúvida..." */}
              {/*   value={newTitle} */}
              {/* /> */}
              {/* {errors.title && ( */}
              {/*   <FieldError errors={[{ message: errors.title[0] }]} /> */}
              {/* )} */}
            </Field>

            <Field>
              <Textarea
                placeholder="Descreva sua dúvida, erro no terminal ou bloqueio conceitual em detalhes..."
                rows={3}
              />
              {/* {errors.content && ( */}
              {/*   <FieldError errors={[{ message: errors.content[0] }]} /> */}
              {/* )} */}
            </Field>
          </CardContent>
          <CardFooter className="border-t pt-3 flex justify-end">
            <Button size="sm" type="submit">
              <Send className="mr-1.5 size-3.5" /> Publicar Dúvida
            </Button>
          </CardFooter>
        </Card>
      </form>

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
                        {new Date(DiscussionThread.createdAt).toLocaleString()}•
                        {Member.role === "admin" ? "Professor" : "Aluno"}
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
                {getCommentsForThread({ thread: DiscussionThread }).then(
                  (comments) =>
                    comments.length > 0 && (
                      <div className="space-y-3 rounded-lg bg-muted/40 p-3.5 border">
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
                                  {new Date(
                                    DiscussionComment.createdAt,
                                  ).toLocaleTimeString()}
                                </MessageFooter>
                              </MessageContent>
                            </Message>
                          ))}
                        </MessageGroup>
                      </div>
                    ),
                )}
              </CardContent>
              <CardFooter>
                {/* Formulário de Resposta */}
                {/* {activeReplyId === thread.id ? ( */}
                {/*   <div className="space-y-2 pt-2"> */}
                {/*     <Textarea */}
                {/*       onChange={(e) => */}
                {/*         setReplyContent((prev) => ({ */}
                {/*           ...prev, */}
                {/*           [thread.id]: e.target.value, */}
                {/*         })) */}
                {/*       } */}
                {/*       placeholder="Escreva sua resposta..." */}
                {/*       rows={2} */}
                {/*       value={replyContent[thread.id] || ""} */}
                {/*     /> */}
                {/*     <div className="flex justify-end gap-2"> */}
                {/*       <Button */}
                {/*         onClick={() => setActiveReplyId(null)} */}
                {/*         size="sm" */}
                {/*         variant="ghost" */}
                {/*       > */}
                {/*         Cancelar */}
                {/*       </Button> */}
                {/*       <Button */}
                {/*         disabled={ */}
                {/*           loading || !(replyContent[thread.id] || "").trim() */}
                {/*         } */}
                {/*         onClick={() => handleReply(thread.id)} */}
                {/*         size="sm" */}
                {/*       > */}
                {/*         Enviar Resposta */}
                {/*       </Button> */}
                {/*     </div> */}
                {/*   </div> */}
                {/* ) : ( */}
                {/*   <Button */}
                {/*     className="h-7 text-xs text-muted-foreground hover:text-foreground" */}
                {/*     onClick={() => setActiveReplyId(thread.id)} */}
                {/*     size="sm" */}
                {/*     variant="ghost" */}
                {/*   > */}
                {/*     <Reply className="mr-1.5 size-3" /> Responder ao Tópico */}
                {/*   </Button> */}
                {/* )} */}
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
