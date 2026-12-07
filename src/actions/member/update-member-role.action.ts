"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { requireMembership } from "@/lib/authorization";
import { defineAction } from "@/lib/define-action";
import { updateMemberRoleValidation } from "@/validations";

import { getMemberOrganizationId, membersPath } from "./_shared";

export const updateMemberRoleAction = defineAction(
  "updateMemberRole",
  updateMemberRoleValidation,
  async ({ memberId, role }) => {
    const organizationId = await getMemberOrganizationId(memberId);
    await requireMembership(organizationId, true);

    await auth.api.updateMemberRole({
      body: { memberId, organizationId, role },
      headers: await nextHeaders(),
    });

    revalidatePath(membersPath(organizationId));
    return ok({ memberId, role });
  },
);
