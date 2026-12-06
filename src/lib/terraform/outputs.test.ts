import assert from "node:assert/strict";
import { test } from "node:test";

import { parseTerraformOutputs } from "./outputs";

test("Terraform output values and keys redact the AWS session token", () => {
  const sessionToken = "temporary-session-token";
  const outputs = parseTerraformOutputs(
    JSON.stringify({
      [sessionToken]: {
        sensitive: false,
        type: "object",
        value: {
          nested: [sessionToken, `prefix-${sessionToken}-suffix`],
        },
      },
    }),
    sessionToken,
  );

  assert.deepEqual(outputs, [
    {
      key: "[REDACTED]",
      sensitive: false,
      type: "object",
      value: {
        nested: ["[REDACTED]", "prefix-[REDACTED]-suffix"],
      },
    },
  ]);
});
