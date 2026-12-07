"use client";

import {
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  PenIcon,
  PlusIcon,
  TrashIcon,
} from "lucide-react";
import { startTransition, useActionState, useState } from "react";

import {
  createCloudCredentialAction,
  deleteCloudCredentialAction,
  toggleCloudCredentialAction,
  updateCloudCredentialAction,
} from "@/actions";
import {
  Badge,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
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
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

type CloudCredentialSummary = {
  accessKeyId: null | string;
  id: string;
  isActive: boolean;
  name: string;
  provider: string;
  region: string;
  subscriptionId: null | string;
  tenantId: null | string;
};

export function CloudCredentialManager({
  credentials,
  organizationId,
}: {
  credentials: CloudCredentialSummary[];
  organizationId: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Provedores de nuvem</CardTitle>
        <CardDescription>
          Configure as credenciais usadas pelos laboratórios Terraform da
          instituição. Os segredos nunca são exibidos.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {credentials.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {credentials.map((credential) => (
              <CloudCredentialRow credential={credential} key={credential.id} />
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhuma credencial configurada.
          </p>
        )}
      </CardContent>
      <CardFooter>
        <CloudCredentialFormDialog organizationId={organizationId} />
      </CardFooter>
    </Card>
  );
}

function CloudCredentialFormDialog({
  credential,
  organizationId,
}: {
  credential?: CloudCredentialSummary;
  organizationId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [showSecrets, setShowSecrets] = useState(false);
  const [provider, setProvider] = useState(credential?.provider || "aws");
  const isEditing = Boolean(credential);
  const action = isEditing
    ? updateCloudCredentialAction
    : createCloudCredentialAction;
  const [state, formAction, pending] = useActionState(action, null);
  useActionFeedback(state, {
    onSuccess: () => setOpen(false),
    success: isEditing
      ? "Credencial atualizada com sucesso."
      : "Credencial criada com sucesso.",
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setProvider(credential?.provider || "aws");
      setShowSecrets(false);
    }
    setOpen(nextOpen);
  };

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogTrigger
        render={
          credential ? (
            <Button size="icon" title="Editar" variant="outline">
              <PenIcon className="size-4" />
            </Button>
          ) : (
            <Button>
              <PlusIcon className="size-4" /> Adicionar provedor
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar credencial" : "Nova credencial"}
          </DialogTitle>
          <DialogDescription>
            Informe os dados da conta que será usada pelo Terraform. Deixe os
            campos de segredo vazios para manter os valores atuais.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction}>
          <FieldGroup className="space-y-4">
            {credential ? (
              <input
                name="cloudCredentialId"
                type="hidden"
                value={credential.id}
              />
            ) : (
              <input
                name="organizationId"
                type="hidden"
                value={organizationId}
              />
            )}

            <Field data-invalid={Boolean(fieldError(state, "name"))}>
              <FieldLabel
                htmlFor={`credential-name-${credential?.id || "new"}`}
              >
                Nome
              </FieldLabel>
              <Input
                defaultValue={credential?.name}
                id={`credential-name-${credential?.id || "new"}`}
                name="name"
                placeholder="AWS laboratório"
                required
              />
              <FieldError errors={fieldError(state, "name")} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldError(state, "provider"))}>
                <FieldLabel
                  htmlFor={`credential-provider-${credential?.id || "new"}`}
                >
                  Provedor
                </FieldLabel>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  id={`credential-provider-${credential?.id || "new"}`}
                  name="provider"
                  onChange={(event) => setProvider(event.target.value)}
                  value={provider}
                >
                  <option value="aws">AWS</option>
                  <option value="gcp">Google Cloud</option>
                  <option value="azure">Microsoft Azure</option>
                  <option value="local">Local</option>
                </select>
                <FieldError errors={fieldError(state, "provider")} />
              </Field>

              <Field data-invalid={Boolean(fieldError(state, "region"))}>
                <FieldLabel
                  htmlFor={`credential-region-${credential?.id || "new"}`}
                >
                  Região
                </FieldLabel>
                <Input
                  defaultValue={credential?.region || "us-east-1"}
                  id={`credential-region-${credential?.id || "new"}`}
                  name="region"
                  placeholder="us-east-1"
                  required
                />
                <FieldError errors={fieldError(state, "region")} />
              </Field>
            </div>

            {provider === "azure" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={Boolean(fieldError(state, "tenantId"))}>
                  <FieldLabel
                    htmlFor={`credential-tenant-${credential?.id || "new"}`}
                  >
                    Tenant ID
                  </FieldLabel>
                  <Input
                    defaultValue={credential?.tenantId ?? ""}
                    id={`credential-tenant-${credential?.id || "new"}`}
                    name="tenantId"
                    required
                  />
                  <FieldError errors={fieldError(state, "tenantId")} />
                </Field>
                <Field
                  data-invalid={Boolean(fieldError(state, "subscriptionId"))}
                >
                  <FieldLabel
                    htmlFor={`credential-subscription-${credential?.id || "new"}`}
                  >
                    Subscription ID
                  </FieldLabel>
                  <Input
                    defaultValue={credential?.subscriptionId ?? ""}
                    id={`credential-subscription-${credential?.id || "new"}`}
                    name="subscriptionId"
                    required
                  />
                  <FieldError errors={fieldError(state, "subscriptionId")} />
                </Field>
              </div>
            )}

            <Field data-invalid={Boolean(fieldError(state, "accessKeyId"))}>
              <FieldLabel
                htmlFor={`credential-access-key-${credential?.id || "new"}`}
              >
                Access key ID
              </FieldLabel>
              <div className="relative">
                <KeyRound className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  defaultValue=""
                  id={`credential-access-key-${credential?.id || "new"}`}
                  name="accessKeyId"
                  placeholder={
                    credential?.accessKeyId
                      ? "Deixe vazio para manter a chave atual"
                      : "AKIA..."
                  }
                  type={showSecrets ? "text" : "password"}
                />
              </div>
              <FieldError errors={fieldError(state, "accessKeyId")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "secretKey"))}>
              <FieldLabel
                htmlFor={`credential-secret-key-${credential?.id || "new"}`}
              >
                Secret key
              </FieldLabel>
              <div className="relative">
                <KeyRound className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  defaultValue=""
                  id={`credential-secret-key-${credential?.id || "new"}`}
                  name="secretKey"
                  placeholder={
                    credential
                      ? "Deixe vazio para manter a chave atual"
                      : "Informe o segredo"
                  }
                  type={showSecrets ? "text" : "password"}
                />
              </div>
              <FieldError errors={fieldError(state, "secretKey")} />
            </Field>

            {provider === "aws" && (
              <Field data-invalid={Boolean(fieldError(state, "sessionToken"))}>
                <FieldLabel
                  htmlFor={`credential-session-token-${credential?.id || "new"}`}
                >
                  AWS session token (opcional)
                </FieldLabel>
                <div className="relative">
                  <KeyRound className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                  <Input
                    autoComplete="new-password"
                    className="pl-9"
                    defaultValue=""
                    id={`credential-session-token-${credential?.id || "new"}`}
                    name="sessionToken"
                    placeholder={
                      credential
                        ? "Deixe vazio para manter o token atual"
                        : "Necessário para credenciais temporárias"
                    }
                    type={showSecrets ? "text" : "password"}
                  />
                </div>
                <FieldError errors={fieldError(state, "sessionToken")} />
              </Field>
            )}

            <Button
              onClick={() => setShowSecrets((visible) => !visible)}
              type="button"
              variant="ghost"
            >
              {showSecrets ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
              {showSecrets ? "Ocultar segredos" : "Mostrar segredos"}
            </Button>

            <DialogFooter>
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
                    : "Adicionar credencial"}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CloudCredentialRow({
  credential,
}: {
  credential: CloudCredentialSummary;
}) {
  const [toggleState, toggleAction, toggling] = useActionState(
    toggleCloudCredentialAction,
    null,
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteCloudCredentialAction,
    null,
  );
  useActionFeedback(toggleState, { success: "Credencial atualizada." });
  useActionFeedback(deleteState, { success: "Credencial excluída." });
  const isPending = toggling || deleting;

  const deleteCredential = () => {
    if (
      !confirm(
        `Excluir a credencial "${credential.name}"? Laboratórios vinculados ficarão sem credencial explícita.`,
      )
    ) {
      return;
    }
    const formData = new FormData();
    formData.set("cloudCredentialId", credential.id);
    startTransition(() => deleteAction(formData));
  };

  const toggleCredential = () => {
    const formData = new FormData();
    formData.set("cloudCredentialId", credential.id);
    formData.set("isActive", String(!credential.isActive));
    startTransition(() => toggleAction(formData));
  };

  return (
    <li>
      <Item size="sm" variant="outline">
        <ItemMedia variant="icon">
          <Cloud className="size-4 text-amber-500" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>
            {credential.name}
            <Badge variant={credential.isActive ? "secondary" : "outline"}>
              {credential.isActive ? "Ativa" : "Inativa"}
            </Badge>
          </ItemTitle>
          <ItemDescription>
            {credential.provider.toUpperCase()} · {credential.region}
            {credential.accessKeyId ? " · chave configurada" : ""}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <ButtonGroup>
            <CloudCredentialFormDialog credential={credential} />
            <Button
              disabled={isPending}
              onClick={toggleCredential}
              size="icon"
              title={credential.isActive ? "Desativar" : "Ativar"}
              variant="outline"
            >
              {credential.isActive ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </Button>
            <Button
              disabled={isPending}
              onClick={deleteCredential}
              size="icon"
              title="Excluir"
              variant="destructive"
            >
              <TrashIcon className="size-4" />
            </Button>
          </ButtonGroup>
        </ItemActions>
      </Item>
    </li>
  );
}
