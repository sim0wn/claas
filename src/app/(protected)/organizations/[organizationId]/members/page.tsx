import { headers as nextHeaders } from "next/headers";
import { notFound } from "next/navigation";

import {
  Avatar,
  AvatarFallback,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { auth } from "@/lib";
import { requireMembership } from "@/lib/authorization";

import { InvitationDialog } from "./_components/invitation-dialog";
import {
  InviteRowActions,
  MemberRowActions,
} from "./_components/member-actions";

export default async function MembersPage({
  params,
}: PageProps<"/organizations/[organizationId]/members">) {
  const { organizationId } = await params;
  const { isStaff, user } = await requireMembership(organizationId);

  const organization = await auth.api.getFullOrganization({
    headers: await nextHeaders(),
    query: { organizationId },
  });
  if (!organization) notFound();

  const getRoleBadgeVariant = (r: string) => {
    switch (r) {
      case "admin":
        return "default";
      case "owner":
        return "destructive";
      default:
        return "secondary";
    }
  };

  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Membros</h1>
          </div>
        </div>
        {isStaff && <InvitationDialog organizationId={organizationId} />}
      </div>

      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">
            Membros ({organization.members.length})
          </TabsTrigger>
          <TabsTrigger value="invites">
            Solicitações pendentes ({organization.invitations.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members">
          <Card>
            <CardHeader>
              <CardTitle>Membros ativos</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Função</TableHead>
                    <TableHead>Membro desde</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {organization.members.map((m) => {
                    return (
                      <TableRow key={m.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="size-8">
                              <AvatarFallback className="text-xs uppercase font-semibold">
                                {m.user?.name
                                  ? m.user.name.substring(0, 2)
                                  : "U"}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium leading-none">
                                {m.user?.name}
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {m.user?.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getRoleBadgeVariant(m.role)}>
                            {m.role.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(m.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          {isStaff && (
                            <MemberRowActions
                              currentRole={m.role}
                              isSelf={m.userId === user.id}
                              memberId={m.id}
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invites">
          <Card>
            <CardHeader>
              <CardTitle>Solicitações pendentes</CardTitle>
              <CardDescription>
                Usuários que foram convidados mas ainda aceitaram fazer parte da
                organização.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {organization.invitations.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  Nenhuma solicitação pendente.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endereço de e-mail</TableHead>
                      <TableHead>Perfil</TableHead>
                      <TableHead>Expiração</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {organization.invitations.map(
                      ({ email, expiresAt, id, role }) => (
                        <TableRow key={id}>
                          <TableCell className="font-medium">{email}</TableCell>
                          <TableCell>
                            <Badge variant={getRoleBadgeVariant(role)}>
                              {role.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(expiresAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right">
                            {isStaff && <InviteRowActions invitationId={id} />}
                          </TableCell>
                        </TableRow>
                      ),
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}
