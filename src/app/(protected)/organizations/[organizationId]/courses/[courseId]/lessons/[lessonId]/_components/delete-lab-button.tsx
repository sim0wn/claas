"use client";

import { Trash2 } from "lucide-react";
import { startTransition, useActionState } from "react";

import { deleteLabAction } from "@/actions";
import { Button } from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

export function DeleteLabButton({
  labId,
  labTitle,
}: {
  labId: number;
  labTitle: string;
}) {
  const [state, formAction, pending] = useActionState(deleteLabAction, null);
  useActionFeedback(state, { success: "Laboratório excluído com sucesso." });

  const handleDelete = () => {
    if (
      !confirm(
        `Excluir o laboratório "${labTitle}"? Esta ação também remove suas dicas, objetivos e verificações. Laboratórios com histórico de implantações ou entregas não podem ser excluídos.`,
      )
    ) {
      return;
    }
    const formData = new FormData();
    formData.set("labId", String(labId));
    startTransition(() => formAction(formData));
  };

  return (
    <Button
      aria-label="Excluir laboratório"
      disabled={pending}
      onClick={handleDelete}
      size="icon"
      title="Excluir laboratório"
      variant="destructive"
    >
      <Trash2 className="size-4" />
    </Button>
  );
}
