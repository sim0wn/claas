"use client";

import type { ReactNode } from "react";

import { reorderLabsAction } from "@/actions";
import { Sortable, SortableItem } from "@/components/ui";
import { useSortableOrder } from "@/hooks/use-sortable-order";

/** Laboratórios de uma lição, reordenáveis por arrastar (somente quem pode editar). */
export function SortableLabList({
  canReorder,
  items,
  lessonId,
  orientation = "grid",
}: {
  canReorder: boolean;
  items: { content: ReactNode; id: number }[];
  lessonId: number;
  orientation?: "grid" | "vertical";
}) {
  const { order, reorder } = useSortableOrder(
    items.map((item) => item.id),
    (labIds) => {
      const formData = new FormData();
      formData.set("lessonId", String(lessonId));
      for (const id of labIds) formData.append("labIds", String(id));
      return reorderLabsAction(null, formData);
    },
  );
  const contentById = new Map(items.map((item) => [item.id, item.content]));

  return (
    <Sortable
      disabled={!canReorder}
      onValueChange={(ids) => reorder(ids as number[])}
      orientation={orientation}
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
