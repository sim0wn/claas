"use client";

import { Trash2 } from "lucide-react";
import { useActionState } from "react";

import { deleteLessonAction } from "@/actions";
import { Button } from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

export function DeleteLessonButton({
  lessonId,
  lessonTitle,
}: {
  lessonId: number;
  lessonTitle: string;
}) {
  const [state, formAction, pending] = useActionState(deleteLessonAction, null);
  useActionFeedback(state, { success: "Módulo excluído com sucesso." });

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!confirm(`Excluir o módulo "${lessonTitle}"?`)) {
          event.preventDefault();
        }
      }}
    >
      <input name="lessonId" type="hidden" value={lessonId} />
      <Button
        aria-label="Excluir módulo"
        disabled={pending}
        size="icon"
        title="Excluir módulo"
        type="submit"
        variant="destructive"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}
