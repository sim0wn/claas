"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib";
import { isMissingAwsSessionToken } from "@/lib/cloud-credential-validation";
import { database } from "@/lib/database";
import { cloudCredential } from "@/schema";

import type { CloudCredentialActionState } from "./create-cloud-credential.actions";

const updateCloudCredentialSchema = z.object({
  accessKeyId: z.string().trim().optional(),
  cloudCredentialId: z.uuid("Credencial inválida."),
  name: z.string().trim().min(2, "Informe um nome para a credencial."),
  provider: z.enum(["aws", "gcp", "azure", "local"]),
  region: z.string().trim().min(1, "Informe a região."),
  secretKey: z.string().trim().optional(),
  sessionToken: z.string().trim().optional(),
  subscriptionId: z.string().trim().optional(),
  tenantId: z.string().trim().optional(),
});

export async function updateCloudCredentialAction(
  _previousState: CloudCredentialActionState,
  formData: FormData,
): Promise<CloudCredentialActionState> {
  const organization = await assertCredentialManagementAccess();
  const parsed = updateCloudCredentialSchema.safeParse({
    accessKeyId: formData.get("accessKeyId") || undefined,
    cloudCredentialId: formData.get("cloudCredentialId"),
    name: formData.get("name"),
    provider: formData.get("provider"),
    region: formData.get("region"),
    secretKey: formData.get("secretKey") || undefined,
    sessionToken: formData.get("sessionToken") || undefined,
    subscriptionId: formData.get("subscriptionId") || undefined,
    tenantId: formData.get("tenantId") || undefined,
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const currentCredential = await database
    .select({
      accessKeyId: cloudCredential.accessKeyId,
      secretKey: cloudCredential.secretKey,
      sessionToken: cloudCredential.sessionToken,
      subscriptionId: cloudCredential.subscriptionId,
      tenantId: cloudCredential.tenantId,
    })
    .from(cloudCredential)
    .where(
      and(
        eq(cloudCredential.id, parsed.data.cloudCredentialId),
        eq(cloudCredential.organizationId, organization.id),
      ),
    )
    .limit(1);

  if (!currentCredential[0]) {
    return {
      errors: { form: ["Credencial não encontrada nesta organização."] },
      success: false,
    };
  }

  const tenantId =
    parsed.data.tenantId ?? currentCredential[0].tenantId ?? undefined;
  const subscriptionId =
    parsed.data.subscriptionId ??
    currentCredential[0].subscriptionId ??
    undefined;
  const accessKeyId =
    parsed.data.accessKeyId ?? currentCredential[0].accessKeyId ?? undefined;
  const sessionToken =
    parsed.data.provider !== "aws"
      ? null
      : (parsed.data.sessionToken ??
        (parsed.data.accessKeyId ? null : currentCredential[0].sessionToken));
  if (parsed.data.provider === "azure" && (!tenantId || !subscriptionId)) {
    return {
      errors: {
        ...(!tenantId ? { tenantId: ["Informe o tenant ID do Azure."] } : {}),
        ...(!subscriptionId
          ? { subscriptionId: ["Informe o subscription ID do Azure."] }
          : {}),
      },
      success: false,
    };
  }
  if (
    parsed.data.provider === "aws" &&
    isMissingAwsSessionToken(accessKeyId, sessionToken)
  ) {
    return {
      errors: {
        sessionToken: [
          "Informe o AWS session token para credenciais temporárias.",
        ],
      },
      success: false,
    };
  }

  const [updatedCredential] = await database
    .update(cloudCredential)
    .set({
      accessKeyId,
      name: parsed.data.name,
      provider: parsed.data.provider,
      region: parsed.data.region,
      secretKey: parsed.data.secretKey ?? currentCredential[0].secretKey,
      sessionToken,
      subscriptionId,
      tenantId,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(cloudCredential.id, parsed.data.cloudCredentialId),
        eq(cloudCredential.organizationId, organization.id),
      ),
    )
    .returning();

  if (!updatedCredential) {
    return {
      errors: { form: ["Não foi possível atualizar a credencial."] },
      success: false,
    };
  }

  revalidatePath("/organizations/settings");

  return {
    cloudCredentialId: updatedCredential.id,
    success: true,
  };
}

async function assertCredentialManagementAccess() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({
    headers: requestHeaders,
  });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const organization = await auth.api.getOrganization({
    headers: requestHeaders,
  });
  if (!organization) unauthorized();

  return organization;
}
