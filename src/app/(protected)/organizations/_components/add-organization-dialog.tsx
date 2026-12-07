"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { createOrganizationAction } from "@/actions";
import {
  Button,
  Dialog,
  DialogClose,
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

export function AddOrganizationDialog() {
  const [state, formAction, pending] = useActionState(
    createOrganizationAction,
    null,
  );
  const [handle] = useState(() => DialogPrimitive.createHandle());

  useActionFeedback(state, {
    onSuccess: () => handle.close(),
    success: "Instituição criada com sucesso!",
  });

  return (
    <Dialog handle={handle}>
      <DialogTrigger
        render={
          <Button>
            <Plus className="mr-2 size-4" /> Criar Instituição
          </Button>
        }
      />
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>Criar Nova Instituição</DialogTitle>
          <DialogDescription>
            Configure uma organização educacional para gerenciar cursos,
            professores, alunos e orçamentos de computação em nuvem.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} id="create-org-form">
          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(fieldError(state, "name"))}>
              <FieldLabel htmlFor="org-name">Nome da Instituição</FieldLabel>
              <Input
                id="org-name"
                name="name"
                placeholder="Ex: Departamento de Engenharia de Software"
                required
              />
              <FieldError errors={fieldError(state, "name")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "slug"))}>
              <FieldLabel htmlFor="org-slug">Slug / Identificador</FieldLabel>
              <Input
                id="org-slug"
                name="slug"
                placeholder="Ex: engenharia-software"
              />
              <FieldError errors={fieldError(state, "slug")} />
            </Field>

            <Field>
              <FieldLabel htmlFor="org-desc">Descrição</FieldLabel>
              <Textarea
                id="org-desc"
                name="description"
                placeholder="Visão geral do departamento ou universidade"
                rows={3}
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={Boolean(fieldError(state, "monthlyBudget"))}>
                <FieldLabel htmlFor="org-budget">
                  Orçamento Mensal ($)
                </FieldLabel>
                <Input
                  defaultValue={1000}
                  id="org-budget"
                  min={0}
                  name="monthlyBudget"
                  type="number"
                />
                <FieldError errors={fieldError(state, "monthlyBudget")} />
              </Field>

              <Field
                data-invalid={Boolean(fieldError(state, "maxConcurrentLabs"))}
              >
                <FieldLabel htmlFor="org-concurrent">
                  Máx. Laboratórios Simultâneos
                </FieldLabel>
                <Input
                  defaultValue={20}
                  id="org-concurrent"
                  min={1}
                  name="maxConcurrentLabs"
                  type="number"
                />
                <FieldError errors={fieldError(state, "maxConcurrentLabs")} />
              </Field>
            </div>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <DialogClose
              render={
                <Button disabled={pending} type="button" variant="outline">
                  Cancelar
                </Button>
              }
            />
            <Button disabled={pending} type="submit">
              {pending ? "Criando..." : "Criar Instituição"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
