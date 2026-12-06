import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseTerraformPlanProgressLine } from "./plan-progress";

describe("parseTerraformPlanProgressLine", () => {
  it("recognizes resource refreshes without retaining state identifiers", () => {
    assert.deepEqual(
      parseTerraformPlanProgressLine(
        "aws_instance.web: Refreshing state... [id=i-secret]",
      ),
      {
        address: "aws_instance.web",
        kind: "resource-refresh",
      },
    );
  });

  it("recognizes nested data-source reads", () => {
    assert.deepEqual(
      parseTerraformPlanProgressLine(
        "module.network.data.aws_subnet_ids.private: Still reading... [10s elapsed]",
      ),
      {
        address: "module.network.data.aws_subnet_ids.private",
        kind: "data-source-read",
      },
    );
  });

  it("ignores plan output that does not represent refresh or data-source progress", () => {
    assert.equal(
      parseTerraformPlanProgressLine(
        "Plan: 1 to add, 0 to change, 0 to destroy.",
      ),
      null,
    );
  });
});
