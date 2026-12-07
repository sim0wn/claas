import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { cloudCredential, organization as organizationTable } from "@/schema";

import { CloudCredentialManager } from "./_components/cloud-credential-manager";
import { OrganizationSettingsForm } from "./_components/organization-settings-form";

export default async function SettingsPage({
  params,
}: PageProps<"/organizations/[organizationId]/settings">) {
  const { organizationId } = await params;
  await requireMembership(organizationId, true);

  const [organizationRecord] = await database
    .select({
      description: organizationTable.description,
      maxConcurrentLabs: organizationTable.maxConcurrentLabs,
      monthlyBudget: organizationTable.monthlyBudget,
      name: organizationTable.name,
      slug: organizationTable.slug,
    })
    .from(organizationTable)
    .where(eq(organizationTable.id, organizationId));

  if (!organizationRecord) notFound();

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
    .where(eq(cloudCredential.organizationId, organizationId));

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
          description: organizationRecord.description ?? "",
          id: organizationId,
          maxConcurrentLabs: organizationRecord.maxConcurrentLabs,
          monthlyBudget: organizationRecord.monthlyBudget,
          name: organizationRecord.name,
          slug: organizationRecord.slug ?? "",
        }}
      />

      <CloudCredentialManager
        credentials={cloudCredentials}
        organizationId={organizationId}
      />
    </main>
  );
}
