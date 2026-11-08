export type AssertionRunSummary = {
  maxScore: number;
  passedCount: number;
  results: ValidationResult[];
  totalCount: number;
  totalScore: number;
};

/**
 * Subset of the CloudCredential schema row used by the Terraform runner.
 * This avoids a circular import between schema.ts and runner.ts.
 */
export type CloudCredentialRecord = {
  accessKeyId: null | string;
  id: string;
  isActive: boolean;
  name: string;
  organizationId: string;
  provider: string; // 'aws' | 'gcp' | 'azure' | 'local'
  region: null | string;
  secretKey: null | string;
};

export type LearningObjective = {
  description: string;
  orderIndex?: number;
};

export type ProgressiveHint = {
  content?: string;
  hint?: string;
  tier: number;
  title: string;
};

export type ProvisioningLogEvent = {
  message: string;
  phase: string;
  status: "error" | "info" | "success" | "warning";
  timestamp: string;
};

export type TerraformOutput = {
  [key: string]: unknown;
  endpoint_url?: string;
  instance_id?: string;
  ip_address?: string;
  ssh_command?: string;
};

export type TerraformOutputRecord = {
  key: string;
  sensitive: boolean;
  type: string;
  value: unknown;
};

export type TerraformRunResult = {
  error?: string;
  events: ProvisioningLogEvent[];
  outputs?: TerraformOutput;
  status: "destroyed" | "failed" | "running";
  success: boolean;
  tfState?: string;
};

export type ValidationAssertion = {
  command: string;
  expectedOutput?: string;
  id?: number | string;
  name: string;
  points?: number;
};

export type ValidationResult = {
  assertionId: number | string;
  executedAt: string;
  name: string;
  output: string;
  passed: boolean;
  pointsAwarded: number;
};
