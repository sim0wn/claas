import { PgDialect } from "drizzle-orm/pg-core";
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  finalizeDeploymentCostQuery,
  recoverStaleDeploymentQuery,
  releaseDeploymentBudgetQuery,
  reserveDeploymentBudgetQuery,
} from "@/lib/deployment-sql";

const dialect = new PgDialect();

test("budget reservations conditionally update the budget and ledger atomically", () => {
  const query = dialect.sqlToQuery(
    reserveDeploymentBudgetQuery({
      deploymentId: 12,
      estimatedCost: 250,
      labId: 7,
      metadata: { source: "test" },
      organizationId: "org-1",
    }),
  );

  assert.match(query.sql, /WITH reserved_organization AS/);
  assert.match(
    query.sql,
    /"o"\."current_spend"[\s\S]*<= "o"\."monthly_budget"/,
  );
  assert.match(query.sql, /UPDATE "Deployment" AS d/);
  assert.match(query.sql, /INSERT INTO "DeploymentCostEntry"/);
  assert.match(query.sql, /SELECT id FROM reserved_organization/);
  assert.equal(query.sql.includes(";"), false);
  assert.ok(query.params.includes("org-1"));
  assert.ok(query.params.includes(250));
});

test("deployment finalization is locked, conditional, and records cost entries once", () => {
  const query = dialect.sqlToQuery(
    finalizeDeploymentCostQuery(12, "deployment_terminated"),
  );

  assert.match(query.sql, /FOR UPDATE/);
  assert.match(query.sql, /"d"\."actual_cost" <= 0/);
  assert.match(query.sql, /CEIL\(estimated_cost::numeric \/ planned_hours\)/);
  assert.match(query.sql, /UPDATE "Organization" AS o/);
  assert.match(query.sql, /'release'/);
  assert.match(query.sql, /'usage'/);
  assert.equal(query.sql.includes(";"), false);
  assert.ok(
    query.params.includes(
      JSON.stringify({
        reason: "deployment_terminated",
        source: "estimate_pending_billing_reconciliation",
      }),
    ),
  );
});

test("budget release and stale recovery guard their state transitions", () => {
  const release = dialect.sqlToQuery(
    releaseDeploymentBudgetQuery(12, "terraform_apply_failed"),
  );
  const recovery = dialect.sqlToQuery(
    recoverStaleDeploymentQuery(12, new Date("2026-01-01T00:00:00.000Z")),
  );

  assert.match(release.sql, /FOR UPDATE/);
  assert.match(release.sql, /"d"\."reserved_cost" > 0/);
  assert.match(release.sql, /UPDATE "Organization" AS o/);

  assert.match(recovery.sql, /FOR UPDATE/);
  assert.match(recovery.sql, /"d"\."status" IN \('pending', 'provisioning'\)/);
  assert.match(recovery.sql, /"d"\."updated_at" < \$\d+/);
  assert.match(recovery.sql, /INSERT INTO "DeploymentLogs"/);
  assert.equal(recovery.sql.includes(";"), false);
});
