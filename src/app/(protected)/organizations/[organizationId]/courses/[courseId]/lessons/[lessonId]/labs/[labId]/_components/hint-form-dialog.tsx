"use client";

import { Pencil, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { saveHintAction } from "@/actions";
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

type HintFormDialogProps = {
  hint?: { content: string; id: number; tier: number; title: string };
  labId: number;
};

export function HintFormDialog({ hint, labId }: HintFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(saveHintAction, null);
  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: hint ? "Dica atualizada." : "Dica criada.",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          hint ? (
            <Button size="icon" variant="outline">
              <Pencil className="size-4" />
            </Button>
          ) : (
            <Button>
              <Plus className="mr-2 size-4" /> Nova dica
            </Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{hint ? "Editar dica" : "Nova dica"}</DialogTitle>
          <DialogDescription>
            Configure o conteúdo que será revelado progressivamente aos alunos.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <input name="labId" type="hidden" value={labId} />
          {hint && <input name="id" type="hidden" value={hint.id} />}
          <Field>
            <FieldLabel htmlFor={`hint-title-${hint?.id ?? "new"}`}>
              Título
            </FieldLabel>
            <Input
              defaultValue={hint?.title ?? ""}
              id={`hint-title-${hint?.id ?? "new"}`}
              name="title"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`hint-tier-${hint?.id ?? "new"}`}>
              Nível (1 a 3)
            </FieldLabel>
            <Input
              defaultValue={hint?.tier ?? 1}
              id={`hint-tier-${hint?.id ?? "new"}`}
              max={3}
              min={1}
              name="tier"
              required
              type="number"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`hint-content-${hint?.id ?? "new"}`}>
              Conteúdo
            </FieldLabel>
            <Textarea
              defaultValue={hint?.content ?? ""}
              id={`hint-content-${hint?.id ?? "new"}`}
              name="content"
              required
              rows={5}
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
