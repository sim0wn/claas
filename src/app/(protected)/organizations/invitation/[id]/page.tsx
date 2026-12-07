import { School, ShieldAlert } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import {
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { auth } from "@/lib/auth";
import { organizationRole } from "@/lib/organization-roles";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const headers = await nextHeaders();

  // Convidado sem sessão: entra por magic link e volta para este convite.
  const session = await auth.api.getSession({ headers });
  if (!session) {
    redirect(
      `/auth?callbackURL=${encodeURIComponent(`/organizations/invitation/${id}`)}`,
    );
  }

  const invitation = await auth.api.getInvitation({
    headers,
    query: { id },
  });
  if (!invitation) notFound();

  if (
    invitation.status != "pending" ||
    (invitation.expiresAt && new Date() > new Date(invitation.expiresAt))
  ) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="size-6" />
            </div>
            <CardTitle className="mt-2">Convite inválido</CardTitle>
            <CardDescription>
              Este convite é inválido, expirou ou já foi aceito.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-center">
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/auth"
            >
              Voltar à página de acesso
            </Link>
          </CardFooter>
        </Card>
      </main>
    );
  }

  const role = organizationRole(invitation.role).label.toLowerCase();

  async function onAccept() {
    "use server";
    await auth.api.acceptInvitation({ body: { invitationId: id }, headers });
  }

  async function onDeny() {
    "use server";
    await auth.api.rejectInvitation({ body: { invitationId: id }, headers });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <School className="size-6" />
          </div>
          <CardTitle className="mt-2 text-2xl">
            Você recebeu um convite!
          </CardTitle>
          <CardDescription>
            Você foi convidado para se juntar a uma instituição no CLaaS. Por
            favor, revise os detalhes abaixo e aceite ou recuse o convite.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          Você foi convidado por {invitation.inviterEmail} para fazer parte da
          instituição {invitation.organizationName} como um {role}.
        </CardContent>
        <CardFooter>
          <Button onClick={onAccept}>Aceitar</Button>
          <Button onClick={onDeny} variant={"destructive"}>
            Recusar
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
