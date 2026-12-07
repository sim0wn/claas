"use client";

import { Reply } from "lucide-react";
import { useActionState, useRef, useState } from "react";

import { createDiscussionCommentAction } from "@/actions";
import { Button, FieldError, Textarea } from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

export function ReplyForm({ threadId }: { threadId: string }) {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    createDiscussionCommentAction,
    null,
  );
  useActionFeedback(state, {
    onSuccess: () => {
      formRef.current?.reset();
      setOpen(false);
    },
    success: "Resposta publicada.",
  });

  if (!open) {
    return (
      <Button
        className="h-7 text-xs text-muted-foreground hover:text-foreground"
        onClick={() => setOpen(true)}
        size="sm"
        variant="ghost"
      >
        <Reply className="mr-1.5 size-3" /> Responder ao Tópico
      </Button>
    );
  }

  return (
    <form action={formAction} className="w-full space-y-2" ref={formRef}>
      <input name="threadId" type="hidden" value={threadId} />
      <Textarea
        name="content"
        placeholder="Escreva sua resposta..."
        required
        rows={2}
      />
      <FieldError errors={fieldError(state, "content")} />
      <div className="flex justify-end gap-2">
        <Button
          onClick={() => setOpen(false)}
          size="sm"
          type="button"
          variant="ghost"
        >
          Cancelar
        </Button>
        <Button disabled={pending} size="sm" type="submit">
          {pending ? "Enviando..." : "Enviar Resposta"}
        </Button>
      </div>
    </form>
  );
}
