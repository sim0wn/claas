import type { TerraformResourceDescriptor } from "./types";

type TerraformPlan = {
  resource_changes?: Array<{
    address?: string;
    change?: {
      actions?: string[];
      after?: Record<string, unknown>;
    };
    provider_name?: string;
    type?: string;
  }>;
};

export function parseTerraformPlanResources(
  plan: unknown,
): TerraformResourceDescriptor[] {
  const typedPlan = plan as TerraformPlan;
  return (typedPlan.resource_changes ?? [])
    .filter((resource) => {
      const actions = resource.change?.actions ?? [];
      return actions.some((action) => ["create", "update"].includes(action));
    })
    .map((resource) => ({
      address: resource.address ?? resource.type ?? "unknown",
      attributes: resource.change?.after ?? {},
      provider: resource.provider_name ?? "unknown",
      resourceType: resource.type ?? "unknown",
    }));
}
