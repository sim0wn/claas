"use client";

import { UserMinus } from "lucide-react";
import { useActionState } from "react";

import { unenrollStudentAction } from "@/actions";
import { Button } from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

export function UnenrollStudentButton({
  enrollmentId,
}: {
  enrollmentId: number;
}) {
  const [state, formAction, pending] = useActionState(
    unenrollStudentAction,
    null,
  );
  useActionFeedback(state, { success: "Aluno desmatriculado com sucesso." });

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!confirm("Desmatricular este aluno do curso?")) {
          event.preventDefault();
        }
      }}
    >
      <input name="enrollmentId" type="hidden" value={enrollmentId} />
      <Button
        aria-label="Desmatricular aluno"
        disabled={pending}
        size="icon-sm"
        type="submit"
        variant="ghost"
      >
        <UserMinus />
      </Button>
    </form>
  );
}
