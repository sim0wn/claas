"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { type ActionResult, GENERIC_ERROR } from "@/lib/action-result";

/**
 * Mantém a ordem de uma lista reordenável: aplica a nova ordem na hora (otimista),
 * persiste no servidor e desfaz com um toast se a operação falhar.
 * Quando o servidor entrega outra ordem (ex.: após `revalidatePath`), ela prevalece.
 */
export function useSortableOrder<T extends number | string>(
  serverIds: T[],
  persist: (ids: T[]) => Promise<ActionResult<unknown>>,
) {
  const serverKey = serverIds.join(",");
  const [seenKey, setSeenKey] = useState(serverKey);
  const [order, setOrder] = useState(serverIds);
  const [pending, startTransition] = useTransition();

  if (seenKey !== serverKey) {
    setSeenKey(serverKey);
    setOrder(serverIds);
  }

  const reorder = (next: T[]) => {
    const previous = order;
    setOrder(next);
    startTransition(async () => {
      try {
        const result = await persist(next);
        if (!result.success) {
          setOrder(previous);
          toast.error(result.error.message);
        }
      } catch {
        setOrder(previous);
        toast.error(GENERIC_ERROR);
      }
    });
  };

  return { order, pending, reorder };
}
