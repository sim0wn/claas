import { and, asc, eq, gt } from "drizzle-orm";

import {
  deploymentLog as deploymentLogTable,
  deploymentOutput as deploymentOutputTable,
  deployment as deploymentTable,
} from "@/schema";

import { database } from "./database";

export type DeploymentLogView = { id: number; message: string; status: string };

export type DeploymentOutputView = {
  description: null | string;
  key: string;
  value: unknown;
};

export type DeploymentSnapshot = NonNullable<
  Awaited<ReturnType<typeof getDeploymentSnapshot>>
>;

export async function getDeploymentSnapshot(
  deploymentId: number,
  afterLogId = 0,
) {
  const [record] = await database
    .select()
    .from(deploymentTable)
    .where(eq(deploymentTable.id, deploymentId));
  if (!record) return null;

  const [logs, outputs] = await Promise.all([
    database
      .select()
      .from(deploymentLogTable)
      .where(
        and(
          eq(deploymentLogTable.deploymentId, deploymentId),
          gt(deploymentLogTable.id, afterLogId),
        ),
      )
      .orderBy(asc(deploymentLogTable.timestamp), asc(deploymentLogTable.id)),
    database
      .select()
      .from(deploymentOutputTable)
      .where(eq(deploymentOutputTable.deploymentId, deploymentId)),
  ]);

  return {
    deployment: {
      actualCost: record.actualCost,
      estimatedCost: record.estimatedCost,
      expiresAt: record.expiresAt.toISOString(),
      id: record.id,
      reservedCost: record.reservedCost,
      status: record.status,
    },
    logs: logs.map(({ id, message, status }): DeploymentLogView => ({
      id,
      message,
      status,
    })),
    outputs: toPublicOutputs(outputs),
  };
}

/** Saídas visíveis ao aluno: as marcadas como sensíveis nunca saem do servidor. */
export function toPublicOutputs(
  outputs: (typeof deploymentOutputTable.$inferSelect)[],
): DeploymentOutputView[] {
  return outputs
    .filter((output) => !output.sensitive)
    .map(({ description, key, value }) => ({ description, key, value }));
}
