"use client";

import { Pen, Plus } from "lucide-react";
import { useActionState, useId, useState } from "react";

import { createLessonAction, updateLessonAction } from "@/actions";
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
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

export function CreateLessonDialog({
  courseId,
  currentCount = 0,
  lesson,
}: {
  courseId: string;
  currentCount?: number;
  lesson?: {
    description: null | string;
    id: number;
    orderIndex: number;
    title: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  const isEditing = Boolean(lesson);
  const [state, formAction, pending] = useActionState(
    isEditing ? updateLessonAction : createLessonAction,
    null,
  );

  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: isEditing
      ? "Módulo atualizado com sucesso!"
      : "Módulo de aula criado com sucesso!",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          lesson ? (
            <Button
              aria-label="Editar módulo"
              size="icon"
              title="Editar módulo"
              variant="outline"
            >
              <Pen className="size-4" />
            </Button>
          ) : (
            <Button>
              <Plus className="mr-2 size-4" /> Adicionar Módulo / Lição
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? "Editar Módulo / Lição"
              : "Adicionar Módulo / Lição ao Curso"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize os dados deste módulo e sua posição no curso."
              : "Crie um módulo temático para vincular laboratórios práticos na nuvem."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} id={`lesson-form-${formId}`}>
          {lesson ? (
            <input name="lessonId" type="hidden" value={lesson.id} />
          ) : (
            <input name="courseId" type="hidden" value={courseId} />
          )}

          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(fieldError(state, "title"))}>
              <FieldLabel htmlFor={`${formId}-title`}>
                Título da Lição
              </FieldLabel>
              <Input
                defaultValue={lesson?.title ?? ""}
                id={`${formId}-title`}
                name="title"
                placeholder="Ex: Máquinas Virtuais e Redes VPC"
                required
              />
              <FieldError errors={fieldError(state, "title")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "orderIndex"))}>
              <FieldLabel htmlFor={`${formId}-order`}>
                Ordem / Sequência
              </FieldLabel>
              <Input
                defaultValue={lesson?.orderIndex ?? currentCount + 1}
                id={`${formId}-order`}
                min={0}
                name="orderIndex"
                type="number"
              />
              <FieldError errors={fieldError(state, "orderIndex")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "description"))}>
              <FieldLabel htmlFor={`${formId}-description`}>
                Descrição
              </FieldLabel>
              <Textarea
                defaultValue={lesson?.description ?? ""}
                id={`${formId}-description`}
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
              {pending
                ? isEditing
                  ? "Salvando..."
                  : "Criando..."
                : isEditing
                  ? "Salvar alterações"
                  : "Criar Lição"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
