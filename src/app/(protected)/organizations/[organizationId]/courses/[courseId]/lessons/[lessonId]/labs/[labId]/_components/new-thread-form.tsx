"use client";

import { MessageSquarePlus, Send } from "lucide-react";
import { useActionState, useRef } from "react";

import { createDiscussionThreadAction } from "@/actions";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  Input,
  Textarea,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

export function NewThreadForm({ labId }: { labId: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    createDiscussionThreadAction,
    null,
  );
  useActionFeedback(state, {
    onSuccess: () => formRef.current?.reset(),
    success: "Dúvida publicada.",
  });

  return (
    <form action={formAction} ref={formRef}>
      <input name="labId" type="hidden" value={labId} />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquarePlus className="size-4 text-primary" /> Tirar uma
            Dúvida ou Compartilhar Feedback
          </CardTitle>
          <CardDescription>
            Discuta problemas, solicite orientação aos professores ou colabore
            com os colegas neste laboratório.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Field data-invalid={Boolean(fieldError(state, "title"))}>
            <Input
              name="title"
              placeholder="Assunto ou resumo da sua dúvida..."
              required
            />
            <FieldError errors={fieldError(state, "title")} />
          </Field>
          <Field data-invalid={Boolean(fieldError(state, "content"))}>
            <Textarea
              name="content"
              placeholder="Descreva sua dúvida, erro no terminal ou bloqueio conceitual em detalhes..."
              required
              rows={3}
            />
            <FieldError errors={fieldError(state, "content")} />
          </Field>
        </CardContent>
        <CardFooter className="flex justify-end border-t pt-3">
          <Button disabled={pending} size="sm" type="submit">
            <Send className="mr-1.5 size-3.5" />
            {pending ? "Publicando..." : "Publicar Dúvida"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
