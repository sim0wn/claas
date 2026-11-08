"use client";

import { UserPlus } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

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
import { authClient } from "@/lib/auth-client";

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
  const [state, formAction, pending] = useActionState(enrollStudentAction, {
    errors: {},
    success: false,
  });
  const { data: activeOrganization } = authClient.useActiveOrganization();

  useEffect(() => {
    if (state.success) {
      toast.success("Aluno matriculado com sucesso no curso!");
    } else if (state.errors) {
      const firstError = Object.values(state.errors).flat()[0];
      if (firstError) toast.error(firstError);
    }
  }, [state]);

  return (
    <Dialog>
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
          <input
            name="organizationId"
            type="hidden"
            value={activeOrganization?.id}
          />

          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(state.errors?.memberId)}>
              <FieldLabel>Membro da Instituição</FieldLabel>
              <Select name="memberId">
                <SelectTrigger>
                  <SelectValue placeholder="Escolha um aluno/membro" />
                </SelectTrigger>
                <SelectContent>
                  {availableMembers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.user.fullName} ({m.user.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state.errors?.memberId && (
                <FieldError errors={[{ message: state.errors.memberId[0] }]} />
              )}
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
