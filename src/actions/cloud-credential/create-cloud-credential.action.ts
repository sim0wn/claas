"use server";

import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { organizationPath } from "@/lib/paths";
import { cloudCredential } from "@/schema";
import { createCloudCredentialValidation } from "@/validations";

export const createCloudCredentialAction = defineAction(
  "createCloudCredential",
  createCloudCredentialValidation,
  async ({ organizationId, ...values }) => {
    await requireMembership(organizationId, true);

    const [created] = await database
      .insert(cloudCredential)
      .values({
        ...values,
        organizationId,
        sessionToken:
          values.provider === "aws" ? values.sessionToken : undefined,
      })
      .returning();

    revalidatePath(`${organizationPath(organizationId)}/settings`);
    return ok({ cloudCredentialId: created.id });
  },
);
