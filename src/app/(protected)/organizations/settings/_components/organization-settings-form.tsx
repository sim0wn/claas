"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import {
  type OrganizationSettingsActionState,
  updateOrganizationSettingsAction,
} from "@/actions";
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

type OrganizationSettings = {
  description: string;
  maxConcurrentLabs: number;
  monthlyBudget: number;
  name: string;
  slug: string;
};

const initialState: OrganizationSettingsActionState = {
  errors: {},
  success: false,
};

export function OrganizationSettingsForm({
  organization,
}: {
  organization: OrganizationSettings;
}) {
  const [state, formAction, pending] = useActionState(
    updateOrganizationSettingsAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      toast.success("Configurações atualizadas com sucesso.");
    } else if (state.errors) {
      const error = Object.values(state.errors).flat().find(Boolean);
      if (error) toast.error(error);
    }
  }, [state]);

  return (
    <form action={formAction}>
      <Card>
        <CardHeader>
          <CardTitle>Configurações da organização</CardTitle>
          <CardDescription>
            Atualize os dados e os limites utilizados pela organização.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={Boolean(state.errors?.name)}>
              <FieldLabel htmlFor="organization-name">Nome</FieldLabel>
              <Input
                defaultValue={organization.name}
                id="organization-name"
                name="name"
                required
              />
              {state.errors?.name && (
                <FieldError errors={[{ message: state.errors.name[0] }]} />
              )}
            </Field>

            <Field data-invalid={Boolean(state.errors?.slug)}>
              <FieldLabel htmlFor="organization-slug">Identificador</FieldLabel>
              <Input
                defaultValue={organization.slug}
                id="organization-slug"
                name="slug"
                required
              />
              {state.errors?.slug && (
                <FieldError errors={[{ message: state.errors.slug[0] }]} />
              )}
            </Field>

            <Field data-invalid={Boolean(state.errors?.description)}>
              <FieldLabel htmlFor="organization-description">
                Descrição
              </FieldLabel>
              <Textarea
                defaultValue={organization.description}
                id="organization-description"
                name="description"
                rows={3}
              />
              {state.errors?.description && (
                <FieldError
                  errors={[{ message: state.errors.description[0] }]}
                />
              )}
            </Field>

            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(state.errors?.monthlyBudget)}>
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
                {state.errors?.monthlyBudget && (
                  <FieldError
                    errors={[{ message: state.errors.monthlyBudget[0] }]}
                  />
                )}
              </Field>

              <Field data-invalid={Boolean(state.errors?.maxConcurrentLabs)}>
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
                {state.errors?.maxConcurrentLabs && (
                  <FieldError
                    errors={[{ message: state.errors.maxConcurrentLabs[0] }]}
                  />
                )}
              </Field>
            </FieldGroup>

            {state.errors?.form && (
              <FieldError errors={[{ message: state.errors.form[0] }]} />
            )}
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
