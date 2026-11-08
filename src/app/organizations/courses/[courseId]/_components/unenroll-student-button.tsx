"use client";

import { UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { unenrollStudentAction, type UnenrollStudentState } from "@/actions";
import { Button } from "@/components/ui";

const initialState: UnenrollStudentState = {};

export function UnenrollStudentButton({
  courseId,
  memberId,
}: {
  courseId: string;
  memberId: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    unenrollStudentAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      toast.success("Aluno desmatriculado com sucesso.");
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [router, state]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!confirm("Desmatricular este aluno do curso?")) {
          event.preventDefault();
        }
      }}
    >
      <input name="courseId" type="hidden" value={courseId} />
      <input name="memberId" type="hidden" value={memberId} />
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
