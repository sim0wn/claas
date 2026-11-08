import type {
  CostEstimate,
  CostEstimateItem,
  TerraformResourceDescriptor,
} from "./types";

import { getAwsHourlyPrice } from "./aws-pricing";

export async function estimateAwsCosts(input: {
  region: string;
  resources: TerraformResourceDescriptor[];
  ttlMinutes: number;
}): Promise<CostEstimate> {
  const items: CostEstimateItem[] = [];
  const warnings: string[] = [];

  for (const resource of input.resources) {
    if (resource.resourceType === "aws_vpc") {
      warnings.push(
        `${resource.address}: VPC não possui cobrança horária direta.`,
      );
      continue;
    }

    if (resource.resourceType === "aws_instance") {
      const instanceType = stringAttribute(resource.attributes.instance_type);
      if (!instanceType) {
        warnings.push(`${resource.address}: instance_type desconhecido.`);
        continue;
      }
      const price = await getAwsHourlyPrice({
        attributes: { unit: "hour" },
        filters: {
          capacitystatus: "Used",
          instanceType,
          operatingSystem: "Linux",
          preInstalledSw: "NA",
          tenancy: "Shared",
        },
        region: input.region,
        serviceCode: "AmazonEC2",
      });
      if (price === null) {
        warnings.push(`${resource.address}: preço EC2 não encontrado.`);
        continue;
      }
      items.push(makeItem(resource, instanceType, price, "instance-hour", 1));
    }

    if (resource.resourceType === "aws_ebs_volume") {
      const size = numberAttribute(resource.attributes.size);
      const volumeType = stringAttribute(resource.attributes.type) ?? "gp3";
      if (size === null) {
        warnings.push(`${resource.address}: tamanho EBS desconhecido.`);
        continue;
      }
      const price = await getAwsHourlyPrice({
        attributes: { unit: "gb-month" },
        filters: { volumeApiName: volumeType },
        region: input.region,
        serviceCode: "AmazonEC2",
      });
      if (price === null) {
        warnings.push(`${resource.address}: preço EBS não encontrado.`);
        continue;
      }
      items.push(
        makeItem(resource, volumeType, price * size, "gb-month", size),
      );
    }
  }

  const hourlyCents = Math.ceil(
    items.reduce((total, item) => total + item.hourlyCents, 0),
  );
  return {
    confidence:
      warnings.length === 0 ? "high" : items.length > 0 ? "medium" : "low",
    currency: "USD",
    hourlyCents,
    items,
    plannedCents: Math.ceil(hourlyCents * Math.max(1, input.ttlMinutes / 60)),
    source: "aws_price_list_api",
    warnings,
  };
}

function makeItem(
  resource: TerraformResourceDescriptor,
  dimension: string,
  hourlyPrice: number,
  unit: string,
  quantity: number,
): CostEstimateItem {
  return {
    currency: "USD",
    dimensions: { dimension },
    hourlyCents: Math.ceil(hourlyPrice * 100),
    quantity,
    resourceAddress: resource.address,
    resourceType: resource.resourceType,
    unit,
    unitPrice: hourlyPrice,
  };
}

function numberAttribute(value: unknown): null | number {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stringAttribute(value: unknown): null | string {
  return typeof value === "string" && value.length > 0 ? value : null;
}
