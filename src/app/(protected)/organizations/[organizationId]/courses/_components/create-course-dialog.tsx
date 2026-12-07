"use client";

import { Pen, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { createCourseAction, updateCourseAction } from "@/actions";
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

export type CourseFormValues = {
  code: null | string;
  description: null | string;
  id: string;
  title: string;
};

export function CreateCourseDialog({
  course,
  organizationId,
}: {
  course?: CourseFormValues;
  organizationId: string;
}) {
  const [open, setOpen] = useState(false);
  const isEditing = Boolean(course);
  const [state, formAction, pending] = useActionState(
    isEditing ? updateCourseAction : createCourseAction,
    null,
  );

  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: isEditing
      ? "Curso atualizado com sucesso!"
      : "Curso criado com sucesso!",
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          course ? (
            <Button size="icon" title="Editar curso" variant="outline">
              <Pen className="size-4" />
            </Button>
          ) : (
            <Button>
              <Plus className="mr-2 size-4" /> Criar Curso
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar Curso" : "Criar Novo Curso"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize os dados básicos deste curso."
              : "Adicione uma grade curricular para organizar módulos, laboratórios e atividades práticas."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} id="course-form">
          {course ? (
            <input name="courseId" type="hidden" value={course.id} />
          ) : (
            <input name="organizationId" type="hidden" value={organizationId} />
          )}
          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(fieldError(state, "title"))}>
              <FieldLabel htmlFor="course-title">Título do Curso</FieldLabel>
              <Input
                defaultValue={course?.title || ""}
                id="course-title"
                name="title"
                placeholder="Ex: Fundamentos de Arquitetura em Nuvem"
                required
              />
              <FieldError errors={fieldError(state, "title")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "code"))}>
              <FieldLabel htmlFor="course-code">
                Código / Sigla da Disciplina
              </FieldLabel>
              <Input
                defaultValue={course?.code || ""}
                id="course-code"
                name="code"
                placeholder="Ex: CC-401"
              />
              <FieldError errors={fieldError(state, "code")} />
            </Field>

            <Field>
              <FieldLabel htmlFor="course-desc">Descrição</FieldLabel>
              <Textarea
                defaultValue={course?.description || ""}
                id="course-desc"
                name="description"
                placeholder="Breve resumo da ementa e objetivos pedagógicos do curso"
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
                ? "Salvando..."
                : isEditing
                  ? "Salvar alterações"
                  : "Criar Curso"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
