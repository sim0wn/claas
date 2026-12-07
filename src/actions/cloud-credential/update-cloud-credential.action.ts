"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireCloudCredentialAccess } from "@/lib/authorization";
import { isMissingAwsSessionToken } from "@/lib/cloud-credential-validation";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { organizationPath } from "@/lib/paths";
import { cloudCredential } from "@/schema";
import { updateCloudCredentialValidation } from "@/validations";

export const updateCloudCredentialAction = defineAction(
  "updateCloudCredential",
  updateCloudCredentialValidation,
  async ({ cloudCredentialId, ...input }) => {
    const { organizationId } = await requireCloudCredentialAccess(
      cloudCredentialId,
      { staff: true },
    );
    const [current] = await database
      .select()
      .from(cloudCredential)
      .where(eq(cloudCredential.id, cloudCredentialId));

    const tenantId = input.tenantId ?? current.tenantId ?? undefined;
    const subscriptionId =
      input.subscriptionId ?? current.subscriptionId ?? undefined;
    const accessKeyId = input.accessKeyId ?? current.accessKeyId ?? undefined;
    // Trocar a chave de acesso invalida o token de sessão anterior.
    const sessionToken =
      input.provider !== "aws"
        ? null
        : (input.sessionToken ??
          (input.accessKeyId ? null : current.sessionToken));

    const fieldErrors: Record<string, string[]> = {};
    if (input.provider === "azure") {
      if (!tenantId) fieldErrors.tenantId = ["Informe o tenant ID do Azure."];
      if (!subscriptionId) {
        fieldErrors.subscriptionId = ["Informe o subscription ID do Azure."];
      }
    }
    if (
      input.provider === "aws" &&
      isMissingAwsSessionToken(accessKeyId, sessionToken)
    ) {
      fieldErrors.sessionToken = [
        "Informe o AWS session token para credenciais temporárias.",
      ];
    }
    if (Object.keys(fieldErrors).length > 0) {
      return fail("Verifique os campos informados.", fieldErrors);
    }

    await database
      .update(cloudCredential)
      .set({
        accessKeyId,
        name: input.name,
        provider: input.provider,
        region: input.region,
        secretKey: input.secretKey ?? current.secretKey,
        sessionToken,
        subscriptionId,
        tenantId,
      })
      .where(eq(cloudCredential.id, cloudCredentialId));

    revalidatePath(`${organizationPath(organizationId)}/settings`);
    return ok({ cloudCredentialId });
  },
);
