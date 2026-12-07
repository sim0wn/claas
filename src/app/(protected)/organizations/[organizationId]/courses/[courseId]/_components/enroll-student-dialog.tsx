"use client";

import { UserPlus } from "lucide-react";
import { useActionState, useState } from "react";

import { enrollStudentAction } from "@/actions";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

export function EnrollStudentDialog({
  availableMembers = [],
  courseId,
}: {
  availableMembers: Array<{
    id: string;
    user: { email: string; fullName: string };
  }>;
  courseId: string;
}) {
  const [open, setOpen] = useState(false);
  const memberItems = availableMembers.map((member) => ({
    label: `${member.user.fullName} (${member.user.email})`,
    value: member.id,
  }));
  const [state, formAction, pending] = useActionState(
    enrollStudentAction,
    null,
  );
  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: "Aluno matriculado com sucesso no curso!",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <Button variant="outline">
            <UserPlus className="mr-2 size-4" /> Matricular Aluno
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Matricular Aluno no Curso</DialogTitle>
          <DialogDescription>
            Selecione um membro da instituição para conceder acesso aos
            laboratórios deste curso.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} id="enroll-student-form">
          <input name="courseId" type="hidden" value={courseId} />

          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(fieldError(state, "memberId"))}>
              <FieldLabel>Membro da Instituição</FieldLabel>
              <Select items={memberItems} name="memberId">
                <SelectTrigger>
                  <SelectValue placeholder="Escolha um aluno/membro" />
                </SelectTrigger>
                <SelectContent>
                  {memberItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={fieldError(state, "memberId")} />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <Button disabled={pending} type="submit">
              {pending ? "Matriculando..." : "Matricular Aluno"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
