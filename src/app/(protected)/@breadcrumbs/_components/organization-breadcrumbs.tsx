import { z } from "zod";

import { BreadcrumbTrail } from "@/components/breadcrumb-trail";
import { requireMembership } from "@/lib/authorization";
import { getBreadcrumbNames } from "@/lib/breadcrumb-names";
import { buildBreadcrumbs, parseSegments } from "@/lib/breadcrumbs";

export async function OrganizationBreadcrumbs({
  organizationId,
  segments,
}: {
  organizationId: string;
  segments?: string[];
}) {
  if (!z.uuid().safeParse(organizationId).success) return <BreadcrumbTrail />;

  // O slot renderiza em paralelo ao layout: nunca revela nomes a quem não é membro.
  await requireMembership(organizationId);

  const { names, organizationName } = await getBreadcrumbNames(
    organizationId,
    parseSegments(segments),
  );
  if (!organizationName) return <BreadcrumbTrail />;

  return (
    <BreadcrumbTrail
      crumbs={[
        { href: "/organizations", label: "Instituições" },
        ...buildBreadcrumbs(
          { id: organizationId, name: organizationName },
          segments,
          names,
        ),
      ]}
    />
  );
}
