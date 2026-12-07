import { eq } from "drizzle-orm";

import { deployment as deploymentTable } from "@/schema";

import { database } from "./database";
import {
  finalizeDeploymentCost,
  releaseDeploymentBudget,
  reserveDeploymentBudget,
} from "./deployment-cost";
import { createLogger } from "./logger";
import { TerraformRunner } from "./terraform/runner";

const log = createLogger("deployment");

/** Roda o `apply`; em qualquer falha libera o orçamento reservado e marca como `failed`. */
export async function applyDeployment(
  runner: TerraformRunner,
  deploymentId: number,
  failureReason: string,
): Promise<boolean> {
  try {
    const result = await runner.apply();
    if (!result.success) {
      await releaseDeploymentBudget(deploymentId, failureReason);
    }
    return result.success;
  } catch (error) {
    log.error({ deploymentId, err: error }, "terraform apply crashed");
    await markFailed(deploymentId, `${failureReason}_exception`);
    return false;
  }
}

/** Destrói o ambiente e, em caso de sucesso, consolida o custo. */
export async function destroyDeployment(
  runner: TerraformRunner,
  deploymentId: number,
  reason: string,
): Promise<boolean> {
  try {
    const result = await runner.destroy();
    if (result.success) await finalizeDeploymentCost(deploymentId, reason);
    return result.success;
  } catch (error) {
    log.error({ deploymentId, err: error }, "terraform destroy crashed");
    await markFailed(deploymentId);
    return false;
  }
}

/** Sinaliza de imediato que o ambiente está sendo destruído (a ação responde antes do `destroy`). */
export async function markDestroying(deploymentId: number) {
  await database
    .update(deploymentTable)
    .set({ status: "destroying" })
    .where(eq(deploymentTable.id, deploymentId));
}

/** Reinicia: destrói, recicla o registro, reserva orçamento e provisiona de novo. */
export async function restartDeployment(
  runner: TerraformRunner,
  deployment: typeof deploymentTable.$inferSelect,
  afterDestroy?: () => Promise<void>,
): Promise<boolean> {
  const deploymentId = deployment.id;
  if (
    !(await destroyDeployment(runner, deploymentId, "deployment_restarted"))
  ) {
    return false;
  }
  await afterDestroy?.();

  await database
    .update(deploymentTable)
    .set({
      actualCost: 0,
      costAccumulated: 0,
      destroyedAt: null,
      reservedCost: 0,
      startedAt: new Date(),
      status: "pending",
      stoppedAt: null,
    })
    .where(eq(deploymentTable.id, deploymentId));

  const reserved = await reserveDeploymentBudget({
    deploymentId,
    estimatedCost: deployment.estimatedCost,
    labId: deployment.labId,
    organizationId: deployment.organizationId,
  });
  if (!reserved) {
    log.warn({ deploymentId }, "budget does not allow restarting deployment");
    await markFailed(deploymentId);
    return false;
  }

  await database
    .update(deploymentTable)
    .set({ status: "provisioning" })
    .where(eq(deploymentTable.id, deploymentId));
  return applyDeployment(runner, deploymentId, "terraform_restart_failed");
}

async function markFailed(deploymentId: number, releaseReason?: string) {
  try {
    if (releaseReason)
      await releaseDeploymentBudget(deploymentId, releaseReason);
    await database
      .update(deploymentTable)
      .set({ status: "failed" })
      .where(eq(deploymentTable.id, deploymentId));
  } catch (error) {
    log.error({ deploymentId, err: error }, "failed to mark deployment failed");
  }
}
