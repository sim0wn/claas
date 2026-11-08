import { and, eq, sql } from "drizzle-orm";

import { database } from "@/lib/database";
import {
  deploymentCostEntry as deploymentCostEntryTable,
  deployment as deploymentTable,
  organization as organizationTable,
} from "@/schema";

export async function finalizeDeploymentCost(
  deploymentId: number,
  reason: string,
) {
  await database.transaction(async (tx) => {
    const records = await tx
      .select()
      .from(deploymentTable)
      .where(eq(deploymentTable.id, deploymentId));
    const deployment = records[0];
    if (!deployment || deployment.actualCost > 0) return;

    const plannedHours = Math.max(
      1,
      Math.ceil(
        (deployment.expiresAt.getTime() - deployment.startedAt.getTime()) /
          3_600_000,
      ),
    );
    const elapsedHours = Math.max(
      1,
      Math.ceil((Date.now() - deployment.startedAt.getTime()) / 3_600_000),
    );
    const hourlyRate = Math.ceil(deployment.estimatedCost / plannedHours);
    const amount = Math.min(
      deployment.estimatedCost,
      Math.max(0, hourlyRate * elapsedHours),
    );
    await tx
      .update(organizationTable)
      .set({
        currentSpend: sql`${organizationTable.currentSpend} + ${amount}`,
        reservedSpend: sql`GREATEST(0, ${organizationTable.reservedSpend} - ${deployment.reservedCost})`,
      })
      .where(eq(organizationTable.id, deployment.organizationId));

    if (deployment.reservedCost > 0) {
      await tx.insert(deploymentCostEntryTable).values({
        amountCents: -deployment.reservedCost,
        deploymentId,
        kind: "release",
        labId: deployment.labId,
        metadata: { reason: "reservation_consumed" },
        organizationId: deployment.organizationId,
      });
    }

    if (amount > 0) {
      await tx.insert(deploymentCostEntryTable).values({
        amountCents: amount,
        deploymentId,
        kind: "usage",
        labId: deployment.labId,
        metadata: { reason, source: "estimate_pending_billing_reconciliation" },
        organizationId: deployment.organizationId,
      });
    }

    await tx
      .update(deploymentTable)
      .set({ actualCost: amount, costAccumulated: amount, reservedCost: 0 })
      .where(eq(deploymentTable.id, deploymentId));
  });
}

export async function releaseDeploymentBudget(
  deploymentId: number,
  reason: string,
) {
  await database.transaction(async (tx) => {
    const records = await tx
      .select()
      .from(deploymentTable)
      .where(eq(deploymentTable.id, deploymentId));
    const deployment = records[0];
    if (!deployment || deployment.reservedCost <= 0) return;

    await tx
      .update(organizationTable)
      .set({
        reservedSpend: sql`GREATEST(0, ${organizationTable.reservedSpend} - ${deployment.reservedCost})`,
      })
      .where(eq(organizationTable.id, deployment.organizationId));

    await tx.insert(deploymentCostEntryTable).values({
      amountCents: -deployment.reservedCost,
      deploymentId,
      kind: "release",
      labId: deployment.labId,
      metadata: { reason },
      organizationId: deployment.organizationId,
    });

    await tx
      .update(deploymentTable)
      .set({ reservedCost: 0 })
      .where(eq(deploymentTable.id, deploymentId));
  });
}

export async function reserveDeploymentBudget(input: {
  deploymentId: number;
  estimatedCost: number;
  labId: number;
  metadata?: Record<string, unknown>;
  organizationId: string;
}): Promise<boolean> {
  if (input.estimatedCost <= 0) return true;

  return database.transaction(async (tx) => {
    const updated = await tx
      .update(organizationTable)
      .set({
        reservedSpend: sql`${organizationTable.reservedSpend} + ${input.estimatedCost}`,
      })
      .where(
        and(
          eq(organizationTable.id, input.organizationId),
          sql`${organizationTable.currentSpend} + ${organizationTable.reservedSpend} + ${input.estimatedCost} <= ${organizationTable.monthlyBudget}`,
        ),
      )
      .returning({ id: organizationTable.id });

    if (updated.length === 0) return false;

    await tx
      .update(deploymentTable)
      .set({ reservedCost: input.estimatedCost })
      .where(eq(deploymentTable.id, input.deploymentId));

    await tx.insert(deploymentCostEntryTable).values({
      amountCents: input.estimatedCost,
      deploymentId: input.deploymentId,
      kind: "reservation",
      labId: input.labId,
      metadata: input.metadata ?? { source: "lab_estimate_fallback" },
      organizationId: input.organizationId,
    });

    return true;
  });
}
