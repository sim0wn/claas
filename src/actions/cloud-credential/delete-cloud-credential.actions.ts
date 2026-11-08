"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { cloudCredential } from "@/schema";

export async function deleteCloudCredentialAction(
  cloudCredentialId: string,
): Promise<{ error?: string; success: boolean }> {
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

  const deleted = await database
    .delete(cloudCredential)
    .where(
      and(
        eq(cloudCredential.id, cloudCredentialId),
        eq(cloudCredential.organizationId, organization.id),
      ),
    )
    .returning();

  if (deleted.length === 0) {
    return {
      error: "Credencial não encontrada nesta organização.",
      success: false,
    };
  }

  revalidatePath("/organizations/settings");
  return { success: true };
}
