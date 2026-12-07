"use client";

import { Trash2 } from "lucide-react";
import { useActionState } from "react";

import { deleteCourseAction } from "@/actions";
import { Button } from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

export function DeleteCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  const [state, formAction, pending] = useActionState(deleteCourseAction, null);
  useActionFeedback(state, { success: "Curso excluído com sucesso." });

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          !confirm(
            `Excluir o curso "${courseTitle}"? Todas as lições, matrículas e laboratórios associados serão removidos.`,
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input name="courseId" type="hidden" value={courseId} />
      <Button
        disabled={pending}
        size="icon"
        title="Excluir curso"
        type="submit"
        variant="destructive"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}
