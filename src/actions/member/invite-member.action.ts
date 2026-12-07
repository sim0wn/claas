"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { requireMembership } from "@/lib/authorization";
import { defineAction } from "@/lib/define-action";
import { inviteMemberValidation } from "@/validations";

import { membersPath } from "./_shared";

export const inviteMemberAction = defineAction(
  "inviteMember",
  inviteMemberValidation,
  async ({ email, organizationId, role }) => {
    await requireMembership(organizationId, true);

    await auth.api.createInvitation({
      body: { email, organizationId, role },
      headers: await nextHeaders(),
    });

    revalidatePath(membersPath(organizationId));
    return ok({ email });
  },
);
