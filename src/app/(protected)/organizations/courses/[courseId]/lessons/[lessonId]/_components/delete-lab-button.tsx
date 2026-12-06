"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { deleteLabAction } from "@/actions";
import { Button } from "@/components/ui";

export function DeleteLabButton({
  courseId,
  labId,
  labTitle,
  lessonId,
}: {
  courseId: string;
  labId: number;
  labTitle: string;
  lessonId: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    if (
      !confirm(
        `Excluir o laboratório "${labTitle}"? Esta ação também remove suas dicas, objetivos e verificações. Laboratórios com histórico de implantações ou entregas não podem ser excluídos.`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await deleteLabAction(labId, courseId, lessonId);
      if (!result.success) {
        toast.error(result.error || "Não foi possível excluir o laboratório.");
        return;
      }

      toast.success("Laboratório excluído com sucesso.");
      router.refresh();
    });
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
