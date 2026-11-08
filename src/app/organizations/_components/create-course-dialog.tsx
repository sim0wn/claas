"use client";

import { Pen, Plus } from "lucide-react";
import { startTransition, useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  type CourseActionState,
  createCourseAction,
  updateCourseAction,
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
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Textarea,
} from "@/components/ui";

export type CourseFormValues = {
  code: null | string;
  description: null | string;
  id: string;
  title: string;
};

export function CreateCourseDialog({ course }: { course?: CourseFormValues }) {
  const [open, setOpen] = useState(false);
  const isEditing = Boolean(course);
  const action = isEditing ? updateCourseAction : createCourseAction;
  const actionWithState = (
    previousState: CourseActionState,
    formData: FormData,
  ) => action(previousState, formData);
  const [state, formAction, pending] = useActionState<
    CourseActionState,
    FormData
  >(actionWithState, {
    errors: {},
    success: false,
  });

  useEffect(() => {
    if (state.success) {
      toast.success(
        isEditing
          ? "Curso atualizado com sucesso!"
          : "Curso criado com sucesso!",
      );
      startTransition(() => setOpen(false));
    } else if (state.errors) {
      const firstError = Object.values(state.errors).flat()[0];
      if (firstError) toast.error(firstError);
    }
  }, [isEditing, state]);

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
          {course && <input name="courseId" type="hidden" value={course.id} />}
          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(state.errors?.title)}>
              <FieldLabel htmlFor="course-title">Título do Curso</FieldLabel>
              <Input
                defaultValue={course?.title || ""}
                id="course-title"
                name="title"
                placeholder="Ex: Fundamentos de Arquitetura em Nuvem"
                required
              />
              {state.errors?.title && (
                <FieldError errors={[{ message: state.errors.title[0] }]} />
              )}
            </Field>

            <Field data-invalid={Boolean(state.errors?.code)}>
              <FieldLabel htmlFor="course-code">
                Código / Sigla da Disciplina
              </FieldLabel>
              <Input
                defaultValue={course?.code || ""}
                id="course-code"
                name="code"
                placeholder="Ex: CC-401"
              />
              {state.errors?.code && (
                <FieldError errors={[{ message: state.errors.code[0] }]} />
              )}
            </Field>

            <Field data-invalid={Boolean(state.errors?.description)}>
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
