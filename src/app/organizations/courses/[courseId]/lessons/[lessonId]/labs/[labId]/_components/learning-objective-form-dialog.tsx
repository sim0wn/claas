"use client";

import { Pencil, Plus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  type LabContentActionState,
  saveLearningObjectiveAction,
} from "@/actions";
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

type LearningObjectiveFormDialogProps = {
  courseId: string;
  labId: number;
  lessonId: number;
  objective?: { description: string; id: number; orderIndex: number };
};

export function LearningObjectiveFormDialog({
  courseId,
  labId,
  lessonId,
  objective,
}: LearningObjectiveFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    saveLearningObjectiveAction,
    { errors: {}, success: false } satisfies LabContentActionState,
  );

  useEffect(() => {
    if (state.success) {
      toast.success(objective ? "Objetivo atualizado." : "Objetivo criado.");
    }
    const error = Object.values(state.errors ?? {}).flat()[0];
    if (error) toast.error(error);
  }, [objective, state]);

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
          <input name="courseId" type="hidden" value={courseId} />
          <input name="labId" type="hidden" value={labId} />
          <input name="lessonId" type="hidden" value={lessonId} />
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
