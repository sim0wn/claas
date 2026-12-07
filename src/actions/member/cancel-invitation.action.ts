"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { requireMembership } from "@/lib/authorization";
import { defineAction } from "@/lib/define-action";
import { cancelInvitationValidation } from "@/validations";

import { getInvitationOrganizationId, membersPath } from "./_shared";

export const cancelInvitationAction = defineAction(
  "cancelInvitation",
  cancelInvitationValidation,
  async ({ invitationId }) => {
    const organizationId = await getInvitationOrganizationId(invitationId);
    await requireMembership(organizationId, true);

    await auth.api.cancelInvitation({
      body: { invitationId },
      headers: await nextHeaders(),
    });

    revalidatePath(membersPath(organizationId));
    return ok({ invitationId });
  },
);
