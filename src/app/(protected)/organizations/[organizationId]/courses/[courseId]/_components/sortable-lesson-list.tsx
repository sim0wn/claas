"use client";

import type { ReactNode } from "react";

import { reorderLessonsAction } from "@/actions";
import { Sortable, SortableItem } from "@/components/ui";
import { useSortableOrder } from "@/hooks/use-sortable-order";

/** Lista de lições do curso reordenável por arrastar (somente quem pode editar). */
export function SortableLessonList({
  canReorder,
  courseId,
  items,
}: {
  canReorder: boolean;
  courseId: string;
  items: { content: ReactNode; id: number }[];
}) {
  const { order, reorder } = useSortableOrder(
    items.map((item) => item.id),
    (lessonIds) => {
      const formData = new FormData();
      formData.set("courseId", courseId);
      for (const id of lessonIds) formData.append("lessonIds", String(id));
      return reorderLessonsAction(null, formData);
    },
  );
  const contentById = new Map(items.map((item) => [item.id, item.content]));

  return (
    <Sortable
      disabled={!canReorder}
      onValueChange={(ids) => reorder(ids as number[])}
      value={order}
    >
      {order
        .filter((id) => contentById.has(id))
        .map((id) => (
          <SortableItem key={id} value={id}>
            {contentById.get(id)}
          </SortableItem>
        ))}
    </Sortable>
  );
}
