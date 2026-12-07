"use client";

import { Pencil, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { saveAssertionAction } from "@/actions";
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
  FieldLabel,
  Input,
  Textarea,
} from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

type AssertionFormDialogProps = {
  assertion?: {
    command: string;
    expect: null | string;
    expectedOutput: null | string;
    id: number;
    name: string;
    points: number;
  };
  labId: number;
};

export function AssertionFormDialog({
  assertion,
  labId,
}: AssertionFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    saveAssertionAction,
    null,
  );
  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: assertion ? "Teste atualizado." : "Teste criado.",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          assertion ? (
            <Button size="icon" variant="outline">
              <Pencil className="size-4" />
            </Button>
          ) : (
            <Button>
              <Plus className="mr-2 size-4" /> Novo teste
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{assertion ? "Editar teste" : "Novo teste"}</DialogTitle>
          <DialogDescription>
            Defina o comando e o resultado esperado da validação.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <input name="labId" type="hidden" value={labId} />
          {assertion && <input name="id" type="hidden" value={assertion.id} />}
          <Field>
            <FieldLabel htmlFor={`assertion-name-${assertion?.id ?? "new"}`}>
              Nome
            </FieldLabel>
            <Input
              defaultValue={assertion?.name ?? ""}
              id={`assertion-name-${assertion?.id ?? "new"}`}
              name="name"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`assertion-command-${assertion?.id ?? "new"}`}>
              Comando
            </FieldLabel>
            <Textarea
              className="font-mono text-xs"
              defaultValue={assertion?.command ?? ""}
              id={`assertion-command-${assertion?.id ?? "new"}`}
              name="command"
              required
              rows={3}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel
                htmlFor={`assertion-expect-${assertion?.id ?? "new"}`}
              >
                Tipo de expectativa
              </FieldLabel>
              <Input
                defaultValue={assertion?.expect ?? ""}
                id={`assertion-expect-${assertion?.id ?? "new"}`}
                name="expect"
                placeholder="contains, equals..."
              />
            </Field>
            <Field>
              <FieldLabel
                htmlFor={`assertion-points-${assertion?.id ?? "new"}`}
              >
                Pontos
              </FieldLabel>
              <Input
                defaultValue={assertion?.points ?? 10}
                id={`assertion-points-${assertion?.id ?? "new"}`}
                max={100}
                min={0}
                name="points"
                required
                type="number"
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor={`assertion-output-${assertion?.id ?? "new"}`}>
              Saída esperada
            </FieldLabel>
            <Textarea
              defaultValue={assertion?.expectedOutput ?? ""}
              id={`assertion-output-${assertion?.id ?? "new"}`}
              name="expectedOutput"
              rows={3}
            />
          </Field>
          <DialogFooter>
            <Button
              onClick={() => setOpen(false)}
              type="button"
              variant="outline"
            >
              Cancelar
            </Button>
            <Button disabled={pending} type="submit">
              {pending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
