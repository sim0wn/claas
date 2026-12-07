import { count, eq } from "drizzle-orm";
import { BookOpen, Cloud, Settings, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  member as memberTable,
  organization as organizationTable,
} from "@/schema";

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  owner: "Proprietário",
};

export default async function OrganizationPage({
  params,
}: PageProps<"/organizations/[organizationId]">) {
  const { organizationId } = await params;
  const { isStaff, member } = await requireMembership(organizationId);

  const [organizationRecord] = await database
    .select()
    .from(organizationTable)
    .where(eq(organizationTable.id, organizationId));
  if (!organizationRecord) notFound();
  const [courseStats, memberStats, credentialStats] = await Promise.all([
    database
      .select({ count: count() })
      .from(courseTable)
      .where(eq(courseTable.organizationId, organizationId)),
    database
      .select({ count: count() })
      .from(memberTable)
      .where(eq(memberTable.organizationId, organizationId)),
    database
      .select({ count: count() })
      .from(cloudCredentialTable)
      .where(eq(cloudCredentialTable.organizationId, organizationId)),
  ]);
  const roleLabel = member
    ? (ROLE_LABELS[member.role] ?? "Membro")
    : "Administrador global";
  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {organizationRecord.name}
            <Badge className="ml-3 align-middle" variant="secondary">
              {roleLabel}
            </Badge>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Visão geral da organização e dos recursos disponíveis.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={`/organizations/${organizationId}/courses`}
          >
            <BookOpen className="mr-2 size-4" /> Cursos
          </Link>
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={`/organizations/${organizationId}/members`}
          >
            <Users className="mr-2 size-4" /> Membros
          </Link>
          {isStaff && (
            <Link
              className={buttonVariants({ variant: "outline" })}
              href={`/organizations/${organizationId}/settings`}
            >
              <Settings className="mr-2 size-4" /> Definições
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      </div>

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
    </main>
  );
}
