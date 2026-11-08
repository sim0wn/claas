"use client";

import { Copy, MoreHorizontal, Trash, UserCheck, XCircle } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import {
  Button,
  ButtonGroup,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function InviteRowActions({
  invitationId,
  token,
}: {
  invitationId: string;
  token: string;
}) {
  const [isPending, startTransition] = useTransition();

  const copyInviteLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/invite/${token}`);
    toast.success("Link do convite copiado!");
  };

  const revokeInviteAction = () => {
    startTransition(async () => {
      if (
        confirm(
          "Deseja revogar este convite? O destinatário não poderá mais utilizá-lo.",
        )
      ) {
        try {
          const { error } = await authClient.organization.cancelInvitation({
            invitationId,
          });
          if (error) {
            toast.error("Falha ao revogar convite.");
          } else {
            toast.success("Convite revogado com sucesso.");
          }
        } catch {
          toast.error("Falha ao revogar convite.");
        }
      }
    });
  };

  return (
    <ButtonGroup>
      <Button onClick={copyInviteLink}>
        <Copy className="size-4" /> Copiar Link
      </Button>
      <Button
        disabled={isPending}
        onClick={revokeInviteAction}
        variant="destructive"
      >
        <XCircle className="size-4" /> Revogar
      </Button>
    </ButtonGroup>
  );
}

export function MemberRowActions({
  currentRole,
  isSelf,
  memberId,
  organizationId,
}: {
  currentRole: string;
  isSelf: boolean;
  memberId: string;
  organizationId: string;
}) {
  const [isPending, startTransition] = useTransition();

  const changeRoleAction = (newRole: string) => {
    startTransition(async () => {
      try {
        const { data, error } = await authClient.organization.updateMemberRole({
          memberId,
          organizationId,
          role: newRole,
        });
        if (!error) {
          toast.success(
            `Função atualizada para ${data.role === "admin" ? "Professor" : "Aluno"}`,
          );
        } else {
          toast.error("Falha ao atualizar papel.");
        }
      } catch {
        toast.error("Falha ao atualizar papel.");
      }
    });
  };

  const removeMemberAction = () => {
    startTransition(async () => {
      if (
        confirm("Tem certeza que deseja remover este membro da instituição?")
      ) {
        try {
          const { error } = await authClient.organization.removeMember({
            memberIdOrEmail: memberId,
            organizationId,
          });
          if (error) {
            toast.error("Falha ao remover membro.");
          } else {
            toast.success("Membro removido da instituição.");
          }
        } catch {
          toast.error("Falha ao remover membro.");
        }
      }
    });
  };

  if (isSelf) {
    return <span className="text-xs text-muted-foreground">(Você)</span>;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button disabled={isPending} size="icon" variant="ghost">
            <MoreHorizontal className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Gerenciar Membro</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {currentRole !== "admin" && (
            <DropdownMenuItem onClick={() => changeRoleAction("admin")}>
              <UserCheck className="mr-2 size-4" /> Tornar Professor
            </DropdownMenuItem>
          )}
          {currentRole !== "user" && (
            <DropdownMenuItem onClick={() => changeRoleAction("user")}>
              <UserCheck className="mr-2 size-4" /> Tornar Aluno
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            onClick={removeMemberAction}
          >
            <Trash className="mr-2 size-4" /> Remover da Instituição
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
