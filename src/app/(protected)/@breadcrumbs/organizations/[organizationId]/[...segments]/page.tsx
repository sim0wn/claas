import { OrganizationBreadcrumbs } from "../../../_components/organization-breadcrumbs";

export default async function OrganizationNestedBreadcrumbs({
  params,
}: PageProps<"/organizations/[organizationId]/[...segments]">) {
  const { organizationId, segments } = await params;
  return (
    <OrganizationBreadcrumbs
      organizationId={organizationId}
      segments={segments}
    />
  );
}
