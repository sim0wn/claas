"use client";

import { UserPlusIcon } from "lucide-react";
import { useActionState, useState } from "react";

import { inviteMemberAction } from "@/actions";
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
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

const ROLE_ITEMS = [
  { label: "Aluno (Acesso aos Laboratórios)", value: "member" },
  { label: "Professor (Gerenciar Cursos e Avaliar)", value: "admin" },
];

export function InvitationDialog({
  organizationId,
}: {
  organizationId: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    inviteMemberAction,
    null,
  );

  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: "Convite enviado com sucesso!",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <Button>
            <UserPlusIcon className="mr-2 size-4" /> Convidar Membro
          </Button>
        }
      />
      <DialogContent className="sm:max-w-120">
        <DialogHeader>
          <DialogTitle>Convidar para a Instituição</DialogTitle>
          <DialogDescription>
            Envie um convite com um papel atribuído (Professor ou Aluno).
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} id="invite-form">
          <input name="organizationId" type="hidden" value={organizationId} />
          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(fieldError(state, "email"))}>
              <FieldLabel htmlFor="invite-email">Endereço de E-mail</FieldLabel>
              <Input
                id="invite-email"
                name="email"
                placeholder="aluno@instituicao.edu.br"
                required
                type="email"
              />
              <FieldError errors={fieldError(state, "email")} />
            </Field>

            <Field>
              <FieldLabel>Função</FieldLabel>
              <Select defaultValue="member" items={ROLE_ITEMS} name="role">
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um papel" />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter className="mt-4">
          <Button
            onClick={() => setOpen(false)}
            type="button"
            variant="outline"
          >
            Cancelar
          </Button>
          <Button disabled={isPending} form="invite-form" type="submit">
            {isPending ? "Enviando convite..." : "Enviar convite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
