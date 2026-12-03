import { eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { forbidden, notFound } from "next/navigation";

import { auth, database } from "@/lib";
import { cloudCredential, organization as organizationTable } from "@/schema";

import { CloudCredentialManager } from "./_components/cloud-credential-manager";
import { OrganizationSettingsForm } from "./_components/organization-settings-form";

export default async function SettingsPage() {
  const headers = await nextHeaders();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) notFound();

  const session = await auth.api.getSession({ headers });
  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (session?.user.role !== "admin" && role !== "admin" && role !== "owner") {
    forbidden();
  }

  const [organizationRecord] = await database
    .select({
      description: organizationTable.description,
      maxConcurrentLabs: organizationTable.maxConcurrentLabs,
      monthlyBudget: organizationTable.monthlyBudget,
      name: organizationTable.name,
      slug: organizationTable.slug,
    })
    .from(organizationTable)
    .where(eq(organizationTable.id, organization.id));

  const cloudCredentials = await database
    .select({
      accessKeyId: cloudCredential.accessKeyId,
      id: cloudCredential.id,
      isActive: cloudCredential.isActive,
      name: cloudCredential.name,
      provider: cloudCredential.provider,
      region: cloudCredential.region,
      subscriptionId: cloudCredential.subscriptionId,
      tenantId: cloudCredential.tenantId,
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

      <OrganizationSettingsForm
        organization={{
          description: organizationRecord?.description ?? "",
          maxConcurrentLabs: organizationRecord?.maxConcurrentLabs ?? 20,
          monthlyBudget: organizationRecord?.monthlyBudget ?? 1000,
          name: organizationRecord?.name ?? organization.name,
          slug: organizationRecord?.slug ?? organization.slug,
        }}
      />

      <CloudCredentialManager credentials={cloudCredentials} />
    </main>
  );
}
