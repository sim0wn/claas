"use client";

import { useActionState } from "react";

import type { ActionResult } from "@/lib/action-result";

import { Button } from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

/** Botão "Excluir" de um item do laboratório (teste, dica ou objetivo); só o `id` viaja ao servidor. */
export function DeleteLabContentForm<T extends ActionResult<unknown>>({
  action,
  id,
  success,
}: {
  action: (previous: null | T, formData: FormData) => Promise<T>;
  id: number;
  success: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  useActionFeedback(state, { success });

  return (
    <form action={formAction}>
      <input name="id" type="hidden" value={id} />
      <Button disabled={pending} type="submit" variant="destructive">
        {pending ? "Excluindo..." : "Excluir"}
      </Button>
    </form>
  );
}
