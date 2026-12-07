import { OrganizationBreadcrumbs } from "../../_components/organization-breadcrumbs";

export default async function OrganizationRootBreadcrumbs({
  params,
}: PageProps<"/organizations/[organizationId]">) {
  const { organizationId } = await params;
  return <OrganizationBreadcrumbs organizationId={organizationId} />;
}
