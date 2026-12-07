"use client";

import { EyeIcon } from "lucide-react";
import { useActionState } from "react";

import { viewHintAction } from "@/actions";
import { Button } from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

/** Desbloqueia uma dica; só o `hintId` viaja ao servidor. */
export function ViewHintForm({ hintId }: { hintId: number }) {
  const [state, formAction, pending] = useActionState(viewHintAction, null);
  useActionFeedback(state);

  return (
    <form action={formAction}>
      <input name="hintId" type="hidden" value={hintId} />
      <Button disabled={pending} type="submit" variant="outline">
        <EyeIcon /> Revelar
      </Button>
    </form>
  );
}
