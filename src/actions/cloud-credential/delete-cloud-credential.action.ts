"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireCloudCredentialAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { organizationPath } from "@/lib/paths";
import { cloudCredential } from "@/schema";
import { cloudCredentialIdValidation } from "@/validations";

export const deleteCloudCredentialAction = defineAction(
  "deleteCloudCredential",
  cloudCredentialIdValidation,
  async ({ cloudCredentialId }) => {
    const { organizationId } = await requireCloudCredentialAccess(
      cloudCredentialId,
      { staff: true },
    );

    await database
      .delete(cloudCredential)
      .where(eq(cloudCredential.id, cloudCredentialId));

    revalidatePath(`${organizationPath(organizationId)}/settings`);
    return ok({ cloudCredentialId });
  },
);
