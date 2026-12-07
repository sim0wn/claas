"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { requireMembership } from "@/lib/authorization";
import { defineAction } from "@/lib/define-action";
import { removeMemberValidation } from "@/validations";

import { getMemberOrganizationId, membersPath } from "./_shared";

export const removeMemberAction = defineAction(
  "removeMember",
  removeMemberValidation,
  async ({ memberId }) => {
    const organizationId = await getMemberOrganizationId(memberId);
    await requireMembership(organizationId, true);

    await auth.api.removeMember({
      body: { memberIdOrEmail: memberId, organizationId },
      headers: await nextHeaders(),
    });

    revalidatePath(membersPath(organizationId));
    return ok({ memberId });
  },
);
