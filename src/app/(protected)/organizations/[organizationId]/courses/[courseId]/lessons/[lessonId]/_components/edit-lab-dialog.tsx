"use client";

import { PenIcon, Plus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import type { LabFileInput } from "@/lib/lab/files";

import { saveLabAction } from "@/actions";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";
import { DIFFICULTY_ITEMS } from "@/lib/lab/options";

import { LabFilesEditor } from "./lab-files-editor";
import { TerraformBlueprintEditor } from "./terraform-blueprint-editor";

export type LabFormValues = {
  [key: string]: unknown;
  cloudCredentialId?: null | string;
  description?: null | string;
  difficulty?: string;
  estimatedHourlyCost?: number;
  id?: number;
  isShared?: boolean;
  title?: string;
  ttlMinutes?: number;
};

const DEFAULT_TERRAFORM_TEMPLATE = `terraform {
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

type ContentState =
  (LabContent & { status: "ready" }) | { status: "error" | "loading" };

type LabContent = { blueprint: null | string; files: LabFileInput[] };

export function EditLabDialog({
  cloudCredentials,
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
  lab?: LabFormValues | null;
  labId?: number;
  lessonId: number;
}) {
  const isEditing = Boolean(lab || labId);
  const activeLabId = lab?.id || labId;

  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(saveLabAction, null);
  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: isEditing
      ? "Laboratório atualizado com sucesso!"
      : "Laboratório criado com sucesso!",
  });

  const content = useLabContent(activeLabId, open);
  const credentialItems = cloudCredentials.map((credential) => ({
    label: `${credential.name} (${credential.provider} · ${credential.region})`,
    value: credential.id,
  }));

  return (
    <Dialog onOpenChange={setOpen} open={open}>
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
          {activeLabId ? (
            <input name="labId" type="hidden" value={activeLabId} />
          ) : (
            <input name="lessonId" type="hidden" value={lessonId} />
          )}
          <FieldGroup className="space-y-4 py-2">
            <Field data-invalid={Boolean(fieldError(state, "title"))}>
              <FieldLabel htmlFor="lab-title">Título do Laboratório</FieldLabel>
              <Input
                defaultValue={lab?.title ?? ""}
                id="lab-title"
                name="title"
                placeholder="Ex: Balanceador de Carga de Alta Disponibilidade"
                required
              />
              <FieldError errors={fieldError(state, "title")} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field
                data-invalid={Boolean(fieldError(state, "cloudCredentialId"))}
              >
                <FieldLabel>Credencial de Nuvem</FieldLabel>
                <Select
                  defaultValue={lab?.cloudCredentialId || undefined}
                  items={credentialItems}
                  name="cloudCredentialId"
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma credencial" />
                  </SelectTrigger>
                  <SelectContent>
                    {credentialItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={fieldError(state, "cloudCredentialId")} />
              </Field>

              <Field>
                <FieldLabel>Dificuldade</FieldLabel>
                <Select
                  defaultValue={lab?.difficulty || "standard"}
                  items={DIFFICULTY_ITEMS}
                  name="difficulty"
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIFFICULTY_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field orientation="horizontal">
              <Checkbox
                defaultChecked={lab?.isShared ?? true}
                id="lab-shared"
                name="isShared"
                value="true"
              />
              <FieldContent>
                <FieldLabel htmlFor="lab-shared">
                  Laboratório compartilhado
                </FieldLabel>
                <FieldDescription>
                  Um único ambiente para toda a turma. Desmarcado, cada aluno
                  recebe o próprio sandbox.
                </FieldDescription>
              </FieldContent>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={Boolean(fieldError(state, "ttlMinutes"))}>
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
                <FieldError errors={fieldError(state, "ttlMinutes")} />
              </Field>

              <Field
                data-invalid={Boolean(fieldError(state, "estimatedHourlyCost"))}
              >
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

            <Field data-invalid={Boolean(fieldError(state, "description"))}>
              <FieldLabel htmlFor="lab-desc">Descrição</FieldLabel>
              <Textarea
                defaultValue={lab?.description ?? ""}
                id="lab-desc"
                name="description"
                placeholder="Visão geral do exercício prático do laboratório"
                rows={2}
              />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "blueprint"))}>
              <FieldLabel>Modelo Terraform (.tf)</FieldLabel>
              {content.status === "ready" && (
                <TerraformBlueprintEditor
                  defaultValue={content.blueprint ?? DEFAULT_TERRAFORM_TEMPLATE}
                />
              )}
              {content.status === "loading" && (
                <Skeleton className="h-80 w-full" />
              )}
              <FieldError errors={fieldError(state, "blueprint")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "files"))}>
              <FieldLabel>Arquivos de inicialização (opcional)</FieldLabel>
              {content.status === "loading" && (
                <Skeleton className="h-32 w-full" />
              )}
              {content.status === "ready" && (
                <LabFilesEditor defaultFiles={content.files} />
              )}
              <FieldError errors={fieldError(state, "files")} />
            </Field>
            {content.status === "error" && (
              <p className="text-sm text-destructive">
                Não foi possível carregar o modelo e os arquivos. Feche e abra o
                diálogo para tentar novamente.
              </p>
            )}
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
            <Button
              disabled={pending || content.status !== "ready"}
              type="submit"
            >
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

/** Carrega blueprint e arquivos de um laboratório existente (somente staff). */
function useLabContent(
  labId: number | undefined,
  enabled: boolean,
): ContentState {
  const [loaded, setLoaded] = useState<{
    content?: LabContent;
    failed?: boolean;
    labId?: number;
  }>({});

  useEffect(() => {
    if (!enabled || !labId) return;
    const controller = new AbortController();
    fetch(`/api/labs/${labId}/files`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const content = (await response.json()) as LabContent;
        setLoaded({ content, labId });
      })
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") {
          setLoaded({ failed: true, labId });
        }
      });
    return () => controller.abort();
  }, [enabled, labId]);

  if (!labId) return { blueprint: null, files: [], status: "ready" };
  if (loaded.labId !== labId) return { status: "loading" };
  if (loaded.failed || !loaded.content) return { status: "error" };
  return { ...loaded.content, status: "ready" };
}
