"use client";

import { Pencil, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { saveLearningObjectiveAction } from "@/actions";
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
  Textarea,
} from "@/components/ui";
import { useActionFeedback } from "@/hooks/use-action-feedback";

type LearningObjectiveFormDialogProps = {
  labId: number;
  objective?: { description: string; id: number; orderIndex: number };
};

export function LearningObjectiveFormDialog({
  labId,
  objective,
}: LearningObjectiveFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    saveLearningObjectiveAction,
    null,
  );
  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: objective ? "Objetivo atualizado." : "Objetivo criado.",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          objective ? (
            <Button size="icon" variant="outline">
              <Pencil className="size-4" />
            </Button>
          ) : (
            <Button size="sm">
              <Plus className="mr-2 size-4" /> Novo objetivo
            </Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {objective ? "Editar objetivo" : "Novo objetivo"}
          </DialogTitle>
          <DialogDescription>
            Cada objetivo é salvo como um item independente.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <input name="labId" type="hidden" value={labId} />
          {objective && <input name="id" type="hidden" value={objective.id} />}
          <input
            name="orderIndex"
            type="hidden"
            value={objective?.orderIndex ?? 0}
          />
          <Field>
            <FieldLabel htmlFor={`objective-${objective?.id ?? "new"}`}>
              Descrição
            </FieldLabel>
            <Textarea
              defaultValue={objective?.description ?? ""}
              id={`objective-${objective?.id ?? "new"}`}
              name="description"
              placeholder="Ex.: Configurar um balanceador de carga..."
              required
              rows={4}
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
