"use client";

import { useActionState } from "react";

import { updateOrganizationSettingsAction } from "@/actions";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Textarea,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

type OrganizationSettings = {
  description: string;
  id: string;
  maxConcurrentLabs: number;
  monthlyBudget: number;
  name: string;
  slug: string;
};

export function OrganizationSettingsForm({
  organization,
}: {
  organization: OrganizationSettings;
}) {
  const [state, formAction, pending] = useActionState(
    updateOrganizationSettingsAction,
    null,
  );
  useActionFeedback(state, {
    success: "Configurações atualizadas com sucesso.",
  });

  return (
    <form action={formAction}>
      <input name="organizationId" type="hidden" value={organization.id} />
      <Card>
        <CardHeader>
          <CardTitle>Configurações da organização</CardTitle>
          <CardDescription>
            Atualize os dados e os limites utilizados pela organização.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={Boolean(fieldError(state, "name"))}>
              <FieldLabel htmlFor="organization-name">Nome</FieldLabel>
              <Input
                defaultValue={organization.name}
                id="organization-name"
                name="name"
                required
              />
              <FieldError errors={fieldError(state, "name")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "slug"))}>
              <FieldLabel htmlFor="organization-slug">Identificador</FieldLabel>
              <Input
                defaultValue={organization.slug}
                id="organization-slug"
                name="slug"
                required
              />
              <FieldError errors={fieldError(state, "slug")} />
            </Field>

            <Field data-invalid={Boolean(fieldError(state, "description"))}>
              <FieldLabel htmlFor="organization-description">
                Descrição
              </FieldLabel>
              <Textarea
                defaultValue={organization.description}
                id="organization-description"
                name="description"
                rows={3}
              />
              <FieldError errors={fieldError(state, "description")} />
            </Field>

            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldError(state, "monthlyBudget"))}>
                <FieldLabel htmlFor="organization-budget">
                  Orçamento mensal (centavos)
                </FieldLabel>
                <Input
                  defaultValue={organization.monthlyBudget}
                  id="organization-budget"
                  min={0}
                  name="monthlyBudget"
                  type="number"
                />
                <FieldError errors={fieldError(state, "monthlyBudget")} />
              </Field>

              <Field
                data-invalid={Boolean(fieldError(state, "maxConcurrentLabs"))}
              >
                <FieldLabel htmlFor="organization-concurrent">
                  Máx. laboratórios simultâneos
                </FieldLabel>
                <Input
                  defaultValue={organization.maxConcurrentLabs}
                  id="organization-concurrent"
                  min={1}
                  name="maxConcurrentLabs"
                  type="number"
                />
                <FieldError errors={fieldError(state, "maxConcurrentLabs")} />
              </Field>
            </FieldGroup>
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <Button disabled={pending} type="submit">
            {pending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
