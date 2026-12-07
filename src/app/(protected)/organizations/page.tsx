import { ArrowRightIcon, School } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";

import {
  Badge,
  buttonVariants,
  Card,
  CardAction,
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
import { auth } from "@/lib";
import { requireSession } from "@/lib/authorization";

import { AddOrganizationDialog } from "./_components/add-organization-dialog";

export default async function OrganizationsPage() {
  const { isGlobalAdmin, session } = await requireSession();
  const activeOrganizationId = session.session.activeOrganizationId;

  const organizations = (
    await auth.api.listOrganizations({ headers: await nextHeaders() })
  ).toSorted(
    (a, b) =>
      Number(b.id === activeOrganizationId) -
        Number(a.id === activeOrganizationId) || a.name.localeCompare(b.name),
  );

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
        {isGlobalAdmin && <AddOrganizationDialog />}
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
              Solicite um convite pelo responsável da sua instituição para fazer
              parte dela.
            </EmptyDescription>
          </EmptyHeader>
          {isGlobalAdmin && (
            <EmptyContent>
              <AddOrganizationDialog />
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {organizations.map(({ id, metadata, name, slug }) => {
            const isActive = id === activeOrganizationId;
            return (
              <Card
                className={
                  isActive
                    ? "flex flex-col justify-between border-primary ring-1 ring-primary transition-all hover:shadow-md"
                    : "flex flex-col justify-between transition-all hover:shadow-md"
                }
                key={id}
              >
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {name}
                    {isActive && <Badge>Ativa</Badge>}
                  </CardTitle>
                  <CardDescription className="line-clamp-2">
                    {slug}
                  </CardDescription>
                  <CardAction>
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <School className="size-5" />
                    </div>
                  </CardAction>
                </CardHeader>
                <CardContent>{metadata}</CardContent>
                <CardFooter>
                  <Link
                    className={buttonVariants({
                      className: "w-full",
                      variant: isActive ? "default" : "outline",
                    })}
                    href={`/organizations/${id}`}
                  >
                    Acessar <ArrowRightIcon className="size-4" />
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
