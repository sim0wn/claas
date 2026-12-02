"use client";

import { UserPlusIcon } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { inviteAction } from "@/actions";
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

export function InvitationDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(inviteAction, {
    errors: [],
    success: false,
  });

  useEffect(() => {
    if (state.success) {
      toast.success("Convite enviado com sucesso!");
      setOpen(false);
    } else if (state.errors && state.errors.length > 0) {
      toast.error(state.errors[0]);
    }
  }, [state]);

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
          <FieldGroup className="space-y-4 py-2">
            <Field
              data-invalid={Boolean(state.errors && state.errors.length > 0)}
            >
              <FieldLabel htmlFor="invite-email">Endereço de E-mail</FieldLabel>
              <Input
                id="invite-email"
                name="email"
                placeholder="aluno@instituicao.edu.br"
                required
                type="email"
              />
              {state.errors && state.errors.length > 0 && (
                <FieldError
                  errors={state.errors.map((message) => ({ message }))}
                />
              )}
            </Field>

            <Field>
              <FieldLabel>Função</FieldLabel>
              <Select defaultValue={"user"} name={"role"}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um papel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">
                    Aluno (Acesso aos Laboratórios)
                  </SelectItem>
                  <SelectItem value="admin">
                    Professor (Gerenciar Cursos e Avaliar)
                  </SelectItem>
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
