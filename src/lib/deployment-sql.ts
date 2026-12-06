import { sql } from "drizzle-orm";

import {
  deployment,
  deploymentCostEntry,
  deploymentLog,
  organization,
} from "@/schema";

export function finalizeDeploymentCostQuery(
  deploymentId: number,
  reason: string,
) {
  const deploymentIdColumn = column("d", deployment.id.name);
  const organizationIdColumn = column("d", deployment.organizationId.name);
  const labIdColumn = column("d", deployment.labId.name);
  const reservedCostColumn = column("d", deployment.reservedCost.name);
  const estimatedCostColumn = column("d", deployment.estimatedCost.name);
  const startedAtColumn = column("d", deployment.startedAt.name);
  const expiresAtColumn = column("d", deployment.expiresAt.name);
  const currentSpendColumn = column("o", organization.currentSpend.name);
  const reservedSpendColumn = column("o", organization.reservedSpend.name);
  const costEntryColumns = [
    targetColumn(deploymentCostEntry.amountCents.name),
    targetColumn(deploymentCostEntry.deploymentId.name),
    targetColumn(deploymentCostEntry.kind.name),
    targetColumn(deploymentCostEntry.labId.name),
    targetColumn(deploymentCostEntry.metadata.name),
    targetColumn(deploymentCostEntry.organizationId.name),
  ];

  return sql`
    WITH candidate AS (
      SELECT
        ${deploymentIdColumn} AS id,
        ${organizationIdColumn} AS organization_id,
        ${labIdColumn} AS lab_id,
        ${reservedCostColumn} AS reserved_cost,
        ${estimatedCostColumn} AS estimated_cost,
        GREATEST(
          1,
          CEIL(EXTRACT(EPOCH FROM (${expiresAtColumn} - ${startedAtColumn})) / 3600)::integer
        ) AS planned_hours,
        GREATEST(
          1,
          CEIL(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - ${startedAtColumn})) / 3600)::integer
        ) AS elapsed_hours
      FROM ${deployment} AS d
      WHERE ${deploymentIdColumn} = ${deploymentId}
        AND ${column("d", deployment.actualCost.name)} <= 0
      FOR UPDATE
    ),
    calculated AS (
      SELECT
        candidate.*,
        LEAST(
          estimated_cost,
          GREATEST(
            0,
            CEIL(estimated_cost::numeric / planned_hours)::integer * elapsed_hours
          )
        ) AS amount
      FROM candidate
    ),
    finalized AS (
      UPDATE ${deployment} AS d
      SET
        ${targetColumn(deployment.actualCost.name)} = calculated.amount,
        ${targetColumn(deployment.costAccumulated.name)} = calculated.amount,
        ${targetColumn(deployment.reservedCost.name)} = 0,
        ${targetColumn(deployment.updatedAt.name)} = CURRENT_TIMESTAMP
      FROM calculated
      WHERE ${column("d", deployment.id.name)} = calculated.id
        AND ${column("d", deployment.actualCost.name)} <= 0
      RETURNING
        calculated.id,
        calculated.organization_id,
        calculated.lab_id,
        calculated.reserved_cost,
        calculated.amount
    ),
    organization_update AS (
      UPDATE ${organization} AS o
      SET
        ${targetColumn(organization.currentSpend.name)} =
          ${currentSpendColumn} + finalized.amount,
        ${targetColumn(organization.reservedSpend.name)} =
          GREATEST(0, ${reservedSpendColumn} - finalized.reserved_cost)
      FROM finalized
      WHERE ${column("o", organization.id.name)} = finalized.organization_id
    ),
    reservation_entry AS (
      INSERT INTO ${deploymentCostEntry} (${sql.join(costEntryColumns, sql`, `)})
      SELECT
        -finalized.reserved_cost,
        finalized.id,
        'release',
        finalized.lab_id,
        ${JSON.stringify({ reason: "reservation_consumed" })}::jsonb,
        finalized.organization_id
      FROM finalized
      WHERE finalized.reserved_cost > 0
    ),
    usage_entry AS (
      INSERT INTO ${deploymentCostEntry} (${sql.join(costEntryColumns, sql`, `)})
      SELECT
        finalized.amount,
        finalized.id,
        'usage',
        finalized.lab_id,
        ${JSON.stringify({
          reason,
          source: "estimate_pending_billing_reconciliation",
        })}::jsonb,
        finalized.organization_id
      FROM finalized
      WHERE finalized.amount > 0
    )
    SELECT id FROM finalized
  `;
}

export function recoverStaleDeploymentQuery(
  deploymentId: number,
  updatedBefore: Date,
) {
  const candidateId = column("d", deployment.id.name);
  const candidateOrganizationId = column("d", deployment.organizationId.name);
  const candidateLabId = column("d", deployment.labId.name);
  const candidateReservedCost = column("d", deployment.reservedCost.name);
  const costEntryColumns = [
    targetColumn(deploymentCostEntry.amountCents.name),
    targetColumn(deploymentCostEntry.deploymentId.name),
    targetColumn(deploymentCostEntry.kind.name),
    targetColumn(deploymentCostEntry.labId.name),
    targetColumn(deploymentCostEntry.metadata.name),
    targetColumn(deploymentCostEntry.organizationId.name),
  ];

  return sql`
    WITH candidate AS (
      SELECT
        ${candidateId} AS id,
        ${candidateOrganizationId} AS organization_id,
        ${candidateLabId} AS lab_id,
        ${candidateReservedCost} AS reserved_cost
      FROM ${deployment} AS d
      WHERE ${candidateId} = ${deploymentId}
        AND ${column("d", deployment.status.name)} IN ('pending', 'provisioning')
        AND ${column("d", deployment.updatedAt.name)} < ${updatedBefore}
      FOR UPDATE
    ),
    recovered AS (
      UPDATE ${deployment} AS d
      SET
        ${targetColumn(deployment.status.name)} = 'failed',
        ${targetColumn(deployment.reservedCost.name)} = 0,
        ${targetColumn(deployment.updatedAt.name)} = CURRENT_TIMESTAMP
      FROM candidate
      WHERE ${column("d", deployment.id.name)} = candidate.id
        AND ${column("d", deployment.status.name)} IN ('pending', 'provisioning')
        AND ${column("d", deployment.updatedAt.name)} < ${updatedBefore}
      RETURNING
        candidate.id,
        candidate.organization_id,
        candidate.lab_id,
        candidate.reserved_cost
    ),
    organization_update AS (
      UPDATE ${organization} AS o
      SET ${targetColumn(organization.reservedSpend.name)} =
        GREATEST(
          0,
          ${column("o", organization.reservedSpend.name)} - recovered.reserved_cost
        )
      FROM recovered
      WHERE ${column("o", organization.id.name)} = recovered.organization_id
        AND recovered.reserved_cost > 0
    ),
    release_entry AS (
      INSERT INTO ${deploymentCostEntry} (${sql.join(costEntryColumns, sql`, `)})
      SELECT
        -recovered.reserved_cost,
        recovered.id,
        'release',
        recovered.lab_id,
        ${JSON.stringify({ reason: "provisioning_timeout" })}::jsonb,
        recovered.organization_id
      FROM recovered
      WHERE recovered.reserved_cost > 0
    ),
    recovery_log AS (
      INSERT INTO ${deploymentLog} (
        ${targetColumn(deploymentLog.deploymentId.name)},
        ${targetColumn(deploymentLog.message.name)},
        ${targetColumn(deploymentLog.phase.name)},
        ${targetColumn(deploymentLog.status.name)}
      )
      SELECT
        recovered.id,
        'Provisioning stopped updating for 15 minutes and was marked failed. Check cloud resources before retrying.',
        'recovery',
        'error'
      FROM recovered
    )
    SELECT id FROM recovered
  `;
}

export function releaseDeploymentBudgetQuery(
  deploymentId: number,
  reason: string,
) {
  const candidateId = column("d", deployment.id.name);
  const candidateOrganizationId = column("d", deployment.organizationId.name);
  const candidateLabId = column("d", deployment.labId.name);
  const candidateReservedCost = column("d", deployment.reservedCost.name);
  const costEntryColumns = [
    targetColumn(deploymentCostEntry.amountCents.name),
    targetColumn(deploymentCostEntry.deploymentId.name),
    targetColumn(deploymentCostEntry.kind.name),
    targetColumn(deploymentCostEntry.labId.name),
    targetColumn(deploymentCostEntry.metadata.name),
    targetColumn(deploymentCostEntry.organizationId.name),
  ];

  return sql`
    WITH candidate AS (
      SELECT
        ${candidateId} AS id,
        ${candidateOrganizationId} AS organization_id,
        ${candidateLabId} AS lab_id,
        ${candidateReservedCost} AS reserved_cost
      FROM ${deployment} AS d
      WHERE ${candidateId} = ${deploymentId}
        AND ${candidateReservedCost} > 0
      FOR UPDATE
    ),
    released AS (
      UPDATE ${deployment} AS d
      SET
        ${targetColumn(deployment.reservedCost.name)} = 0,
        ${targetColumn(deployment.updatedAt.name)} = CURRENT_TIMESTAMP
      FROM candidate
      WHERE ${column("d", deployment.id.name)} = candidate.id
        AND ${column("d", deployment.reservedCost.name)} > 0
      RETURNING
        candidate.id,
        candidate.organization_id,
        candidate.lab_id,
        candidate.reserved_cost
    ),
    organization_update AS (
      UPDATE ${organization} AS o
      SET ${targetColumn(organization.reservedSpend.name)} =
        GREATEST(
          0,
          ${column("o", organization.reservedSpend.name)} - released.reserved_cost
        )
      FROM released
      WHERE ${column("o", organization.id.name)} = released.organization_id
    ),
    release_entry AS (
      INSERT INTO ${deploymentCostEntry} (${sql.join(costEntryColumns, sql`, `)})
      SELECT
        -released.reserved_cost,
        released.id,
        'release',
        released.lab_id,
        ${JSON.stringify({ reason })}::jsonb,
        released.organization_id
      FROM released
    )
    SELECT id FROM released
  `;
}

export function reserveDeploymentBudgetQuery(input: {
  deploymentId: number;
  estimatedCost: number;
  labId: number;
  metadata: Record<string, unknown>;
  organizationId: string;
}) {
  return sql`
    WITH reserved_organization AS (
      UPDATE ${organization} AS o
      SET ${targetColumn(organization.reservedSpend.name)} =
        ${column("o", organization.reservedSpend.name)} + ${input.estimatedCost}
      WHERE ${column("o", organization.id.name)} = ${input.organizationId}
        AND ${column("o", organization.currentSpend.name)}
          + ${column("o", organization.reservedSpend.name)}
          + ${input.estimatedCost}
          <= ${column("o", organization.monthlyBudget.name)}
      RETURNING ${column("o", organization.id.name)} AS id
    ),
    deployment_update AS (
      UPDATE ${deployment} AS d
      SET
        ${targetColumn(deployment.reservedCost.name)} = ${input.estimatedCost},
        ${targetColumn(deployment.updatedAt.name)} = CURRENT_TIMESTAMP
      FROM reserved_organization
      WHERE ${column("d", deployment.id.name)} = ${input.deploymentId}
      RETURNING ${column("d", deployment.id.name)} AS id
    ),
    reservation_entry AS (
      INSERT INTO ${deploymentCostEntry} (
        ${targetColumn(deploymentCostEntry.amountCents.name)},
        ${targetColumn(deploymentCostEntry.deploymentId.name)},
        ${targetColumn(deploymentCostEntry.kind.name)},
        ${targetColumn(deploymentCostEntry.labId.name)},
        ${targetColumn(deploymentCostEntry.metadata.name)},
        ${targetColumn(deploymentCostEntry.organizationId.name)}
      )
      SELECT
        ${input.estimatedCost},
        ${input.deploymentId},
        'reservation',
        ${input.labId},
        ${JSON.stringify(input.metadata)}::jsonb,
        reserved_organization.id
      FROM reserved_organization
    )
    SELECT id FROM reserved_organization
  `;
}

function column(alias: string, name: string) {
  return sql`${sql.identifier(alias)}.${sql.identifier(name)}`;
}

function targetColumn(name: string) {
  return sql.identifier(name);
}
