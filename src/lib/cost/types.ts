export type CostEstimate = {
  confidence: "high" | "low" | "medium";
  currency: "USD";
  hourlyCents: number;
  items: CostEstimateItem[];
  plannedCents: number;
  source: string;
  warnings: string[];
};

export type CostEstimateItem = {
  currency: "USD";
  dimensions: Record<string, string>;
  hourlyCents: number;
  quantity: number;
  resourceAddress: string;
  resourceType: string;
  unit: string;
  unitPrice: number;
};

export type TerraformResourceDescriptor = {
  address: string;
  attributes: Record<string, unknown>;
  provider: string;
  resourceType: string;
};
