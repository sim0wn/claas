"use client";

import { Copy, MoreHorizontal, Trash, UserCheck, XCircle } from "lucide-react";
import { startTransition, useActionState } from "react";
import { toast } from "sonner";

import {
  cancelInvitationAction,
  removeMemberAction,
  updateMemberRoleAction,
} from "@/actions";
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
import { useActionFeedback } from "@/hooks/use-action-feedback";

export function InviteRowActions({ invitationId }: { invitationId: string }) {
  const [state, formAction, isPending] = useActionState(
    cancelInvitationAction,
    null,
  );
  useActionFeedback(state, { success: "Convite revogado com sucesso." });

  const copyInviteLink = () => {
    navigator.clipboard.writeText(
      `${window.location.origin}/organizations/invitation/${invitationId}`,
    );
    toast.success("Link do convite copiado!");
  };

  return (
    <ButtonGroup>
      <Button onClick={copyInviteLink} type="button">
        <Copy className="size-4" /> Copiar Link
      </Button>
      <form
        action={formAction}
        onSubmit={(event) => {
          if (
            !confirm(
              "Deseja revogar este convite? O destinatário não poderá mais utilizá-lo.",
            )
          ) {
            event.preventDefault();
          }
        }}
      >
        <input name="invitationId" type="hidden" value={invitationId} />
        <Button disabled={isPending} type="submit" variant="destructive">
          <XCircle className="size-4" /> Revogar
        </Button>
      </form>
    </ButtonGroup>
  );
}

export function MemberRowActions({
  currentRole,
  isSelf,
  memberId,
}: {
  currentRole: string;
  isSelf: boolean;
  memberId: string;
}) {
  const [roleState, roleAction, rolePending] = useActionState(
    updateMemberRoleAction,
    null,
  );
  const [removeState, removeAction, removePending] = useActionState(
    removeMemberAction,
    null,
  );
  useActionFeedback(roleState, {
    success: (data) =>
      `Função atualizada para ${data.role === "admin" ? "Professor" : "Aluno"}`,
  });
  useActionFeedback(removeState, {
    success: "Membro removido da instituição.",
  });

  if (isSelf) {
    return <span className="text-xs text-muted-foreground">(Você)</span>;
  }

  const isTeacher = currentRole === "admin" || currentRole === "owner";
  const changeRole = (role: "admin" | "member") => {
    const formData = new FormData();
    formData.set("memberId", memberId);
    formData.set("role", role);
    startTransition(() => roleAction(formData));
  };
  const remove = () => {
    if (
      !confirm("Tem certeza que deseja remover este membro da instituição?")
    ) {
      return;
    }
    const formData = new FormData();
    formData.set("memberId", memberId);
    startTransition(() => removeAction(formData));
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            disabled={rolePending || removePending}
            size="icon"
            variant="ghost"
          >
            <MoreHorizontal className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Gerenciar Membro</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {currentRole !== "admin" && (
            <DropdownMenuItem onClick={() => changeRole("admin")}>
              <UserCheck className="mr-2 size-4" /> Tornar Professor
            </DropdownMenuItem>
          )}
          {isTeacher && (
            <DropdownMenuItem onClick={() => changeRole("member")}>
              <UserCheck className="mr-2 size-4" /> Tornar Aluno
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            onClick={remove}
          >
            <Trash className="mr-2 size-4" /> Remover da Instituição
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
