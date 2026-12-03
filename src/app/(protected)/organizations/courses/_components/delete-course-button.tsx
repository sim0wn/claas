"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { deleteCourseAction } from "@/actions";
import { Button } from "@/components/ui";

export function DeleteCourseButton({
  courseId,
  courseTitle,
}: {
  courseId: string;
  courseTitle: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    if (
      !confirm(
        `Excluir o curso "${courseTitle}"? Todas as lições, matrículas e laboratórios associados serão removidos.`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await deleteCourseAction(courseId);
      if (!result.success) {
        toast.error(result.error || "Não foi possível excluir o curso.");
        return;
      }

      toast.success("Curso excluído com sucesso.");
      router.refresh();
    });
  };

  return (
    <Button
      disabled={pending}
      onClick={handleDelete}
      size="icon"
      title="Excluir curso"
      variant="destructive"
    >
      <Trash2 className="size-4" />
    </Button>
  );
}
