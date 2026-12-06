"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib";
import { isMissingAwsSessionToken } from "@/lib/cloud-credential-validation";
import { database } from "@/lib/database";
import { cloudCredential } from "@/schema";

export type CloudCredentialActionState = {
  cloudCredentialId?: string;
  errors?: Record<string, string[] | undefined>;
  success?: boolean;
};

const providerSchema = z.enum(["aws", "gcp", "azure", "local"]);

const createCloudCredentialSchema = z
  .object({
    accessKeyId: z.string().trim().optional(),
    name: z.string().trim().min(2, "Informe um nome para a credencial."),
    provider: providerSchema,
    region: z.string().trim().min(1, "Informe a região."),
    secretKey: z.string().trim().optional(),
    sessionToken: z.string().trim().optional(),
    subscriptionId: z.string().trim().optional(),
    tenantId: z.string().trim().optional(),
  })
  .superRefine((credential, context) => {
    if (credential.provider === "azure") {
      if (!credential.tenantId) {
        context.addIssue({
          code: "custom",
          message: "Informe o tenant ID do Azure.",
          path: ["tenantId"],
        });
      }
      if (!credential.subscriptionId) {
        context.addIssue({
          code: "custom",
          message: "Informe o subscription ID do Azure.",
          path: ["subscriptionId"],
        });
      }
    }
    if (
      credential.provider === "aws" &&
      isMissingAwsSessionToken(credential.accessKeyId, credential.sessionToken)
    ) {
      context.addIssue({
        code: "custom",
        message: "Informe o AWS session token para credenciais temporárias.",
        path: ["sessionToken"],
      });
    }
  });

export async function createCloudCredentialAction(
  _previousState: CloudCredentialActionState,
  formData: FormData,
): Promise<CloudCredentialActionState> {
  const organization = await assertCredentialManagementAccess();
  const parsed = createCloudCredentialSchema.safeParse({
    accessKeyId: formData.get("accessKeyId") || undefined,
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

  const [createdCredential] = await database
    .insert(cloudCredential)
    .values({
      accessKeyId: parsed.data.accessKeyId,
      name: parsed.data.name,
      organizationId: organization.id,
      provider: parsed.data.provider,
      region: parsed.data.region,
      secretKey: parsed.data.secretKey,
      sessionToken:
        parsed.data.provider === "aws" ? parsed.data.sessionToken : undefined,
      subscriptionId: parsed.data.subscriptionId,
      tenantId: parsed.data.tenantId,
    })
    .returning();

  revalidatePath("/organizations/settings");

  return {
    cloudCredentialId: createdCredential.id,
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
