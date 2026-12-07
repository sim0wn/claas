"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

import type { ActionResult } from "@/lib/action-result";

type Options<T> = {
  onError?: () => void;
  onSuccess?: (data: T) => void;
  success?: ((data: T) => string) | string;
};

/** Primeira mensagem de erro de um campo, para uso com `FieldError`. */
export function fieldError<T>(
  state: ActionResult<T> | null,
  field: string,
): undefined | { message: string }[] {
  if (!state || state.success) return undefined;
  const message = state.error.fieldErrors?.[field]?.[0];
  return message ? [{ message }] : undefined;
}

/**
 * Exibe o feedback (toast) do resultado de uma Server Action usada com `useActionState`.
 * Cada novo estado gera no máximo um toast.
 */
export function useActionFeedback<T>(
  state: ActionResult<T> | null,
  { onError, onSuccess, success }: Options<T> = {},
) {
  const handled = useRef<typeof state>(null);
  const callbacks = useRef({ onError, onSuccess, success });

  useEffect(() => {
    callbacks.current = { onError, onSuccess, success };
  });

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    const { onError, onSuccess, success } = callbacks.current;
    if (state.success) {
      const message =
        typeof success === "function" ? success(state.data) : success;
      if (message) toast.success(message);
      onSuccess?.(state.data);
    } else {
      toast.error(state.error.message);
      onError?.();
    }
  }, [state]);
}
