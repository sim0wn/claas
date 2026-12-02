import { and, eq, inArray, lt, sql } from "drizzle-orm";

import { database } from "@/lib/database";
import {
  deploymentCostEntry as deploymentCostEntryTable,
  deploymentLog as deploymentLogTable,
  deployment as deploymentTable,
  organization as organizationTable,
} from "@/schema";

const STALE_DEPLOYMENT_AGE_MS = 15 * 60 * 1000;

export async function recoverStaleDeployment(deploymentId: number) {
  const updatedBefore = new Date(Date.now() - STALE_DEPLOYMENT_AGE_MS);

  return database.transaction(async (tx) => {
    const [staleDeployment] = await tx
      .update(deploymentTable)
      .set({ status: "failed" })
      .where(
        and(
          eq(deploymentTable.id, deploymentId),
          inArray(deploymentTable.status, ["pending", "provisioning"]),
          lt(deploymentTable.updatedAt, updatedBefore),
        ),
      )
      .returning({
        labId: deploymentTable.labId,
        organizationId: deploymentTable.organizationId,
        reservedCost: deploymentTable.reservedCost,
      });

    if (!staleDeployment) return false;

    if (staleDeployment.reservedCost > 0) {
      await tx
        .update(organizationTable)
        .set({
          reservedSpend: sql`GREATEST(0, ${organizationTable.reservedSpend} - ${staleDeployment.reservedCost})`,
        })
        .where(eq(organizationTable.id, staleDeployment.organizationId));

      await tx.insert(deploymentCostEntryTable).values({
        amountCents: -staleDeployment.reservedCost,
        deploymentId,
        kind: "release",
        labId: staleDeployment.labId,
        metadata: { reason: "provisioning_timeout" },
        organizationId: staleDeployment.organizationId,
      });

      await tx
        .update(deploymentTable)
        .set({ reservedCost: 0 })
        .where(eq(deploymentTable.id, deploymentId));
    }

    await tx.insert(deploymentLogTable).values({
      deploymentId,
      message:
        "Provisioning stopped updating for 15 minutes and was marked failed. Check cloud resources before retrying.",
      phase: "recovery",
      status: "error",
    });

    return true;
  });
}
