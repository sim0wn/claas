"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import {
  PersonalSettingsState,
  revokeOtherPersonalSessionsAction,
  revokePersonalSessionFormAction,
  updatePersonalProfileAction,
} from "@/actions";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

type SettingsProps = {
  profile: {
    email: string;
    image: null | string;
    name: string;
  };
  sessions: Array<{
    createdAt: string;
    expiresAt: string;
    id: string;
    isCurrent: boolean;
    updatedAt: string;
    userAgent: null | string;
  }>;
};

const initialState: PersonalSettingsState = {};

export function ProfileSettingsForm({ profile, sessions }: SettingsProps) {
  const router = useRouter();
  const [profileState, profileAction, profilePending] = useActionState(
    updatePersonalProfileAction,
    initialState,
  );
  const [sessionState, sessionAction, sessionPending] = useActionState(
    revokePersonalSessionFormAction,
    initialState,
  );
  const [othersState, othersAction, othersPending] = useActionState(
    revokeOtherPersonalSessionsAction,
    initialState,
  );

  useEffect(() => {
    if (profileState.success) {
      toast.success("Configurações atualizadas.");
      router.refresh();
    }
    if (sessionState.success || othersState.success) {
      toast.success("Sessões revogadas.");
      router.refresh();
    }
  }, [othersState.success, profileState.success, router, sessionState.success]);

  return (
    <main className="flex gap-6 flex-col">
      <form action={profileAction}>
        <Card>
          <CardHeader>
            <CardTitle>Perfil</CardTitle>
            <CardDescription>Atualize os dados do seu perfil.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="personal-name">Nome completo</FieldLabel>
                <Input
                  defaultValue={profile.name}
                  id="personal-name"
                  name="name"
                  required
                />
                {profileState.errors?.name && (
                  <FieldError
                    errors={[{ message: profileState.errors.name[0] }]}
                  />
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="personal-email">E-mail</FieldLabel>
                <Input
                  defaultValue={profile.email}
                  disabled
                  id="personal-email"
                  type="email"
                />
                <FieldDescription>
                  Não é possível alterar seu endereço de e-mail.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="personal-image">Avatar (URL)</FieldLabel>
                <div className="flex gap-2">
                  <Avatar className="size-8">
                    <AvatarImage alt="" src={profile.image ?? undefined} />
                    <AvatarFallback>{profile.name.slice(0, 2)}</AvatarFallback>
                  </Avatar>
                  <Input
                    defaultValue={profile.image ?? ""}
                    disabled
                    id="personal-image"
                    name="image"
                    placeholder="https://..."
                    type="url"
                  />
                </div>
                {profileState.errors?.image && (
                  <FieldError
                    errors={[{ message: profileState.errors.image[0] }]}
                  />
                )}
              </Field>
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Button disabled={profilePending} type="submit">
              {profilePending ? "Salvando..." : "Salvar perfil"}
            </Button>
          </CardFooter>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Sessões ativas</CardTitle>
          <CardDescription>
            Somente metadados não sensíveis são exibidos.
          </CardDescription>
          <CardAction>
            <form action={othersAction}>
              <Button
                disabled={othersPending}
                type="submit"
                variant="destructive"
              >
                Revogar outras sessões
              </Button>
            </form>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dispositivo</TableHead>
                <TableHead>Último acesso</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="font-medium">
                      {item.isCurrent && "(Sessão atual) "}
                      {item.userAgent || "Dispositivo desconhecido"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Criada em <FormattedDate value={item.createdAt} /> ·
                      expira em <FormattedDate value={item.expiresAt} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <FormattedDate value={item.updatedAt} />
                  </TableCell>
                  <TableCell>
                    {!item.isCurrent && (
                      <form action={sessionAction}>
                        <input name="sessionId" type="hidden" value={item.id} />
                        <Button
                          disabled={sessionPending}
                          size="sm"
                          type="submit"
                          variant="ghost"
                        >
                          Revogar
                        </Button>
                      </form>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </main>
  );
}

function FormattedDate({ value }: { value: string }) {
  return (
    <>
      {new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(
        new Date(value),
      )}
    </>
  );
}
