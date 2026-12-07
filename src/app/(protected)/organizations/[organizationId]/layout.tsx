import { notFound } from "next/navigation";
import { z } from "zod";

import { requireMembership } from "@/lib/authorization";

import { ActiveOrganizationSync } from "../_components/active-organization-sync";

export default async function OrganizationLayout({
  children,
  params,
}: LayoutProps<"/organizations/[organizationId]">) {
  const { organizationId } = await params;
  if (!z.uuid().safeParse(organizationId).success) notFound();

  const { session } = await requireMembership(organizationId);

  return (
    <>
      {children}
      <ActiveOrganizationSync
        activeOrganizationId={session.session.activeOrganizationId ?? null}
        organizationId={organizationId}
      />
    </>
  );
}
