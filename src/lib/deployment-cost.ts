import { database } from "@/lib/database";
import {
  finalizeDeploymentCostQuery,
  releaseDeploymentBudgetQuery,
  reserveDeploymentBudgetQuery,
} from "@/lib/deployment-sql";

export async function finalizeDeploymentCost(
  deploymentId: number,
  reason: string,
) {
  await database.execute(
    finalizeDeploymentCostQuery(deploymentId, reason),
    "objects",
  );
}

export async function releaseDeploymentBudget(
  deploymentId: number,
  reason: string,
) {
  await database.execute(
    releaseDeploymentBudgetQuery(deploymentId, reason),
    "objects",
  );
}

export async function reserveDeploymentBudget(input: {
  deploymentId: number;
  estimatedCost: number;
  labId: number;
  metadata?: Record<string, unknown>;
  organizationId: string;
}): Promise<boolean> {
  if (input.estimatedCost <= 0) return true;

  const reserved = await database.execute<{ id: string }>(
    reserveDeploymentBudgetQuery({
      ...input,
      metadata: input.metadata ?? { source: "lab_estimate_fallback" },
    }),
    "objects",
  );

  return reserved.length > 0;
}
