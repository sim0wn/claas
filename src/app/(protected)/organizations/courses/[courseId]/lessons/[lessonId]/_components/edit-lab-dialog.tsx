"use client";

import { PenIcon, Plus } from "lucide-react";
import { startTransition, useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { createLabAction, type LabActionState } from "@/actions";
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
  Textarea,
} from "@/components/ui";

import { TerraformBlueprintEditor } from "./terraform-blueprint-editor";

export type LabFormValues = {
  [key: string]: unknown;
  blueprint?: null | string;
  bootstrap?: null | string;
  cloudCredentialId?: null | string;
  description?: null | string;
  difficulty?: string;
  estimatedHourlyCost?: number;
  id?: number;
  isShared?: boolean;
  title?: string;
  ttlMinutes?: number;
};

export function EditLabDialog({
  cloudCredentials,
  courseId,
  lab,
  labId,
  lessonId,
}: {
  cloudCredentials: Array<{
    id: string;
    isActive: boolean;
    name: string;
    provider: string;
    region: string;
  }>;
  courseId: string;
  lab?: LabFormValues | null;
  labId?: number;
  lessonId: number;
}) {
  const isEditing = Boolean(lab || labId);
  const activeLabId = lab?.id || labId;

  const [open, setOpen] = useState(false);
  const [cloudCredentialId, setCloudCredentialId] = useState(
    lab?.cloudCredentialId || "",
  );
  const [difficulty, setDifficulty] = useState(lab?.difficulty || "standard");
  const [isShared, setIsShared] = useState(
    lab?.isShared !== undefined ? String(lab.isShared) : "true",
  );

  const [state, formAction, pending] = useActionState(createLabAction, {
    errors: {},
    success: false,
  } satisfies LabActionState);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setCloudCredentialId(lab?.cloudCredentialId || "");
      setDifficulty(lab?.difficulty || "standard");
      setIsShared(lab?.isShared !== undefined ? String(lab.isShared) : "true");
    }
    setOpen(nextOpen);
  };

  useEffect(() => {
    if (state.success) {
      toast.success(
        isEditing
          ? "Laboratório atualizado com sucesso!"
          : "Laboratório criado com sucesso!",
      );
      startTransition(() => setOpen(false));
    } else if (state.errors) {
      const firstError = Object.values(state.errors).flat()[0];
      if (firstError) toast.error(firstError);
    }
  }, [state, isEditing]);

  const defaultTerraformTemplate = `terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

resource "aws_instance" "web" {
  ami           = "ami-0c55b159cbfafe1f0"
  instance_type = "t3.medium"

  tags = {
    Name = "CLaaS-Lab-Node"
  }
}

output "ip_address" {
  value = aws_instance.web.public_ip
}

output "endpoint_url" {
  value = "http://\${aws_instance.web.public_ip}:8080"
}`;

  const defaultBootstrapScript = `#!/bin/bash
sudo apt update && sudo apt install -y nginx
sudo systemctl start nginx`;

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogTrigger
        render={
          isEditing ? (
            <Button size="icon" variant="outline">
              <PenIcon className="size-4" />
            </Button>
          ) : (
            <Button>
              <Plus className="mr-2 size-4" /> Novo laboratório
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-162.5 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? "Editar Especificação de Laboratório"
              : "Adicionar Especificação de Laboratório"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize as configurações e o código Terraform deste laboratório em nuvem."
              : "Configure um ambiente de laboratório em nuvem baseado em Terraform para este módulo."}
          </DialogDescription>
        </DialogHeader>

        <form
          action={formAction}
          id="edit-lab-form"
          key={
            open
              ? activeLabId
                ? `edit-lab-${activeLabId}`
                : "new-lab"
              : "closed"
          }
        >
          {activeLabId && (
            <input name="labId" type="hidden" value={activeLabId} />
          )}
          <input name="lessonId" type="hidden" value={lessonId} />
          <input name="courseId" type="hidden" value={courseId} />
          <input
            name="cloudCredentialId"
            type="hidden"
            value={cloudCredentialId}
          />
          <input name="difficulty" type="hidden" value={difficulty} />
          <input name="isShared" type="hidden" value={isShared} />

          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(state.errors?.title)}>
              <FieldLabel htmlFor="lab-title">Título do Laboratório</FieldLabel>
              <Input
                defaultValue={lab?.title ?? ""}
                id="lab-title"
                name="title"
                placeholder="Ex: Balanceador de Carga de Alta Disponibilidade"
                required
              />
              {state.errors?.title && (
                <FieldError errors={[{ message: state.errors.title[0] }]} />
              )}
            </Field>

            <div className="grid grid-cols-3 gap-3">
              <Field data-invalid={Boolean(state.errors?.cloudCredentialId)}>
                <FieldLabel>Credencial de Nuvem</FieldLabel>
                <Select
                  onValueChange={(val) => setCloudCredentialId(val ?? "")}
                  value={cloudCredentialId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma credencial" />
                  </SelectTrigger>
                  <SelectContent>
                    {cloudCredentials.map((credential) => (
                      <SelectItem key={credential.id} value={credential.id}>
                        {credential.name} ({credential.provider} ·{" "}
                        {credential.region})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {state.errors?.cloudCredentialId && (
                  <FieldError
                    errors={[{ message: state.errors.cloudCredentialId[0] }]}
                  />
                )}
              </Field>

              <Field>
                <FieldLabel>Modo de Implantação</FieldLabel>
                <Select
                  onValueChange={(val) => setIsShared(val ?? "true")}
                  value={isShared}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Compartilhado (Turma)</SelectItem>
                    <SelectItem value="false">Sandbox Individual</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel>Dificuldade</FieldLabel>
                <Select
                  onValueChange={(val) => setDifficulty(val ?? "standard")}
                  value={difficulty}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="guided">Guiado</SelectItem>
                    <SelectItem value="standard">Padrão</SelectItem>
                    <SelectItem value="challenge">Desafio</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={Boolean(state.errors?.ttlMinutes)}>
                <FieldLabel htmlFor="ttlMinutes">
                  Janela TTL (Minutos)
                </FieldLabel>
                <Input
                  defaultValue={lab?.ttlMinutes ?? 120}
                  id="ttlMinutes"
                  min={5}
                  name="ttlMinutes"
                  type="number"
                />
                {state.errors?.ttlMinutes && (
                  <FieldError
                    errors={[{ message: state.errors.ttlMinutes[0] }]}
                  />
                )}
              </Field>

              <Field data-invalid={Boolean(state.errors?.estimatedHourlyCost)}>
                <FieldLabel htmlFor="estimatedHourlyCost">
                  Custo por Hora (Centavos)
                </FieldLabel>
                <Input
                  defaultValue={lab?.estimatedHourlyCost ?? 25}
                  id="estimatedHourlyCost"
                  min={0}
                  name="estimatedHourlyCost"
                  type="number"
                />
              </Field>
            </div>

            <Field data-invalid={Boolean(state.errors?.description)}>
              <FieldLabel htmlFor="lab-desc">
                Descrição & Objetivos de Aprendizado
              </FieldLabel>
              <Textarea
                defaultValue={lab?.description ?? ""}
                id="lab-desc"
                name="description"
                placeholder="Visão geral do exercício prático do laboratório"
                rows={2}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="lab-blueprint">Modelo Terraform (.tf)</FieldLabel>
              <TerraformBlueprintEditor
                defaultValue={lab?.blueprint ?? defaultTerraformTemplate}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="lab-bootstrap">
                Script Shell de Inicialização (Opcional)
              </FieldLabel>
              <Textarea
                className="font-mono text-xs"
                defaultValue={lab?.bootstrap ?? defaultBootstrapScript}
                id="lab-bootstrap"
                name="bootstrap"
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
                  ? "Salvar Alterações"
                  : "Salvar Laboratório"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
