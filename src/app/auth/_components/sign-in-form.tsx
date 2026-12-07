"use client";

import { InfoIcon } from "lucide-react";
import { useActionState } from "react";

import { signInAction } from "@/actions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

export function SignInForm({ callbackURL }: { callbackURL?: string }) {
  const [state, formAction, pending] = useActionState(signInAction, null);
  useActionFeedback(state);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Acessar</CardTitle>
        <CardDescription>
          O acesso é feito através de um <strong>Magic Link</strong> enviado
          para o seu email.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={formAction} id="sign-in-form">
          {callbackURL && (
            <input name="callbackURL" type="hidden" value={callbackURL} />
          )}
          <Field>
            <FieldLabel htmlFor="email">E-mail</FieldLabel>
            <Input id="email" name="email" type="email" />
            <FieldError errors={fieldError(state, "email")} />
          </Field>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col space-y-4">
        {state?.success && (
          <Alert>
            <InfoIcon />
            <AlertTitle>Enviado com sucesso</AlertTitle>
            <AlertDescription>
              Acesse o endereço enviado para o seu e-mail para autenticar-se na
              aplicação
            </AlertDescription>
          </Alert>
        )}
        <Button
          className="w-full"
          disabled={pending}
          form="sign-in-form"
          type="submit"
        >
          {pending ? "Enviando Magic Link..." : "Enviar Magic Link"}
        </Button>
      </CardFooter>
    </Card>
  );
}
