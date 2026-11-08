import { eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { forbidden, notFound } from "next/navigation";

import { auth, database } from "@/lib";
import { cloudCredential } from "@/schema";

import { CloudCredentialManager } from "./_components/cloud-credential-manager";

export default async function SettingsPage() {
  const headers = await nextHeaders();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) notFound();

  const session = await auth.api.getSession({ headers });
  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (session?.user.role !== "admin" && role !== "admin" && role !== "owner") {
    forbidden();
  }

  const cloudCredentials = await database
    .select({
      accessKeyId: cloudCredential.accessKeyId,
      id: cloudCredential.id,
      isActive: cloudCredential.isActive,
      name: cloudCredential.name,
      provider: cloudCredential.provider,
      region: cloudCredential.region,
    })
    .from(cloudCredential)
    .where(eq(cloudCredential.organizationId, organization.id));

  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-6 max-w-5xl">
      <div className="flex items-center gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Definições</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Defina os limites de orçamento, políticas de concorrência e os
            provedores de nuvem utilizados pela instituição.
          </p>
        </div>
      </div>

      <CloudCredentialManager credentials={cloudCredentials} />
    </main>
  );
}
