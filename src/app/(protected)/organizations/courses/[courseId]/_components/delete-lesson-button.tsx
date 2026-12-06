"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { deleteLessonAction } from "@/actions";
import { Button } from "@/components/ui";

export function DeleteLessonButton({
  courseId,
  lessonId,
  lessonTitle,
}: {
  courseId: string;
  lessonId: number;
  lessonTitle: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    if (!confirm(`Excluir o módulo "${lessonTitle}"?`)) return;

    startTransition(async () => {
      const result = await deleteLessonAction(lessonId, courseId);
      if (!result.success) {
        toast.error(result.error || "Não foi possível excluir o módulo.");
        return;
      }

      toast.success("Módulo excluído com sucesso.");
      router.refresh();
    });
  };

  return (
    <Button
      aria-label="Excluir módulo"
      disabled={pending}
      onClick={handleDelete}
      size="icon"
      title="Excluir módulo"
      variant="destructive"
    >
      <Trash2 className="size-4" />
    </Button>
  );
}
