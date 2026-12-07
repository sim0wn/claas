import * as z from "zod";

import { organizationIdField } from "./common";

const memberRole = z.enum(["admin", "member"], {
  message: "Selecione um papel válido.",
});

export const inviteMemberValidation = z.object({
  email: z.email("Endereço de e-mail inválido."),
  organizationId: organizationIdField,
  role: memberRole.default("member"),
});

export const removeMemberValidation = z.object({
  memberId: z.uuid("Membro inválido."),
});

export const updateMemberRoleValidation = z.object({
  memberId: z.uuid("Membro inválido."),
  role: memberRole,
});

export const cancelInvitationValidation = z.object({
  invitationId: z.uuid("Convite inválido."),
});
