import { count, eq } from "drizzle-orm";
import { BookOpen, Cloud, School, Settings, Users } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { unauthorized } from "next/navigation";

import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  member as memberTable,
  organization as organizationTable,
} from "@/schema";

import { AddOrganizationDialog } from "./_components/add-organization-dialog";
import { SelectOrganization } from "./_components/select-organization";

export default async function OrganizationsPage() {
  const headers = await nextHeaders();

  const session = await auth.api.getSession({ headers });
  if (!session?.user) unauthorized();

  const currentOrganization = await auth.api.getOrganization({ headers });

  if (!currentOrganization) {
    const organizations = await auth.api.listOrganizations({ headers });

    return (
      <main className="container mx-auto flex-1 p-6 md:p-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Suas instituições de ensino
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Escolha uma instituição de ensino para acessar os cursos e
              laboratórios.
            </p>
          </div>
          {session.user.role === "admin" && <AddOrganizationDialog />}
        </div>

        {organizations.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <School className="size-7" />
              </EmptyMedia>
              <EmptyTitle>Nenhuma instituição encontrada</EmptyTitle>
              <EmptyDescription>
                Você ainda não faz parte de nenhuma instituição de ensino.
                Solicite um convite pelo responsável da sua instituição para
                fazer parte dela.
              </EmptyDescription>
            </EmptyHeader>
            {session.user.role === "admin" && (
              <EmptyContent>
                <AddOrganizationDialog />
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {organizations.map(({ id, metadata, name, slug }) => (
              <Card
                className="flex flex-col justify-between transition-all hover:shadow-md"
                key={id}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <School className="size-5" />
                    </div>
                  </div>
                  <CardTitle className="mt-3 text-lg">{name}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {slug}
                  </CardDescription>
                </CardHeader>
                <CardContent>{metadata}</CardContent>
                <CardFooter>
                  <SelectOrganization organizationId={id} />
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>
    );
  }

  const { role } = await auth.api.getActiveMemberRole({ headers });
  const [organizationRecord] = await database
    .select()
    .from(organizationTable)
    .where(eq(organizationTable.id, currentOrganization.id));
  const [courseStats, memberStats, credentialStats] = await Promise.all([
    database
      .select({ count: count() })
      .from(courseTable)
      .where(eq(courseTable.organizationId, currentOrganization.id)),
    database
      .select({ count: count() })
      .from(memberTable)
      .where(eq(memberTable.organizationId, currentOrganization.id)),
    database
      .select({ count: count() })
      .from(cloudCredentialTable)
      .where(eq(cloudCredentialTable.organizationId, currentOrganization.id)),
  ]);
  const isStaff =
    role === "owner" || role === "admin" || session.user.role === "admin";
  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {currentOrganization.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Visão geral da organização e dos recursos disponíveis.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            className={buttonVariants({ variant: "outline" })}
            href="/organizations/courses"
          >
            <BookOpen className="mr-2 size-4" /> Cursos
          </Link>
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={"/organizations/members"}
          >
            <Users className="mr-2 size-4" /> Membros
          </Link>
          {isStaff && (
            <Link
              className={buttonVariants({ variant: "outline" })}
              href={`/organizations/settings`}
            >
              <Settings className="mr-2 size-4" /> Definições
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Cursos</CardTitle>
            <BookOpen className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {courseStats[0]?.count ?? 0}
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">
            Cursos cadastrados
          </CardFooter>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Membros</CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {memberStats[0]?.count ?? 0}
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">
            Usuários na organização
          </CardFooter>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Credenciais</CardTitle>
            <Cloud className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {credentialStats[0]?.count ?? 0}
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">
            Provedores configurados
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Seu acesso</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">
            {role === "owner"
              ? "Proprietário"
              : role === "admin"
                ? "Administrador"
                : "Membro"}
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">
            {session.user.email}
          </CardFooter>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sobre a organização</CardTitle>
            <CardDescription>
              Informações gerais e limites configurados para o ambiente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Identificador</span>
              <span className="font-medium">
                {organizationRecord?.slug || "—"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Orçamento mensal</span>
              <span className="font-medium">
                ${((organizationRecord?.monthlyBudget || 0) / 100).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Gasto confirmado</span>
              <span className="font-medium">
                ${((organizationRecord?.currentSpend || 0) / 100).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Reservado</span>
              <span className="font-medium">
                ${((organizationRecord?.reservedSpend || 0) / 100).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">
                Laboratórios simultâneos
              </span>
              <span className="font-medium">
                {organizationRecord?.maxConcurrentLabs || 0}
              </span>
            </div>
            {organizationRecord?.description && (
              <p className="border-t pt-3 text-muted-foreground">
                {organizationRecord.description}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Atalhos</CardTitle>
            <CardDescription>
              Acesse rapidamente as áreas da organização.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/organizations/courses"
            >
              <BookOpen className="mr-2 size-4" /> Gerenciar cursos
            </Link>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/organizations/members"
            >
              <Users className="mr-2 size-4" /> Gerenciar membros
            </Link>
            {isStaff && (
              <Link
                className={buttonVariants({ variant: "outline" })}
                href="/organizations/settings"
              >
                <Settings className="mr-2 size-4" /> Definições
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
