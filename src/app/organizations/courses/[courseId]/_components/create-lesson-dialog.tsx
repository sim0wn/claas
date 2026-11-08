"use client";

import { Plus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { createLessonAction } from "@/actions";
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
  Textarea,
} from "@/components/ui";

export function CreateLessonDialog({
  courseId,
  currentCount = 0,
  organizationId,
}: {
  courseId: string;
  currentCount?: number;
  organizationId: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createLessonAction, {
    errors: {},
    success: false,
  });

  useEffect(() => {
    if (state.success) {
      toast.success("Módulo de aula criado com sucesso!");
      setOpen(false);
    } else if (state.errors) {
      const firstError = Object.values(state.errors).flat()[0];
      if (firstError) toast.error(firstError);
    }
  }, [state]);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <Button>
            <Plus className="mr-2 size-4" /> Adicionar Módulo / Lição
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Adicionar Módulo / Lição ao Curso</DialogTitle>
          <DialogDescription>
            Crie um módulo temático para vincular laboratórios práticos na nuvem.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} id="create-lesson-form">
          <input name="courseId" type="hidden" value={courseId} />
          <input name="organizationId" type="hidden" value={organizationId} />

          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(state.errors?.title)}>
              <FieldLabel htmlFor="lesson-title">Título da Lição</FieldLabel>
              <Input
                id="lesson-title"
                name="title"
                placeholder="Ex: Máquinas Virtuais e Redes VPC"
                required
              />
              {state.errors?.title && (
                <FieldError errors={[{ message: state.errors.title[0] }]} />
              )}
            </Field>

            <Field data-invalid={Boolean(state.errors?.orderIndex)}>
              <FieldLabel htmlFor="lesson-order">Ordem / Sequência</FieldLabel>
              <Input
                defaultValue={currentCount + 1}
                id="lesson-order"
                min={0}
                name="orderIndex"
                type="number"
              />
            </Field>

            <Field data-invalid={Boolean(state.errors?.description)}>
              <FieldLabel htmlFor="lesson-desc">Descrição</FieldLabel>
              <Textarea
                id="lesson-desc"
                name="description"
                placeholder="Tópicos abordados, padrões de arquitetura e pré-requisitos"
                rows={3}
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <Button
              disabled={pending}
              onClick={() => setOpen(false)}
              type="button"
              variant="outline"
            >
              Cancelar
            </Button>
            <Button disabled={pending} type="submit">
              {pending ? "Criando..." : "Criar Lição"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
