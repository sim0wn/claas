import assert from "node:assert/strict";
import { test } from "node:test";

import { extractOutputDescriptions, parseTerraformOutputs } from "./outputs";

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
    { sessionToken },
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

test("Terraform outputs carry the optional description from the blueprint", () => {
  const outputs = parseTerraformOutputs(
    JSON.stringify({
      bucket: { sensitive: false, type: "string", value: "lab-bucket" },
      ip: { sensitive: false, type: "string", value: "10.0.0.1" },
    }),
    { descriptions: { bucket: "Nome do bucket S3" } },
  );

  assert.equal(outputs[0].description, "Nome do bucket S3");
  assert.equal("description" in outputs[1], false);
});

test("output descriptions are read from HCL-to-JSON configuration", () => {
  assert.deepEqual(
    extractOutputDescriptions({
      output: {
        bucket: [{ description: " Nome do bucket ", value: "x" }],
        inline: { description: "Formato JSON", value: "y" },
        none: [{ value: "z" }],
      },
    }),
    { bucket: "Nome do bucket", inline: "Formato JSON" },
  );
  assert.deepEqual(extractOutputDescriptions(null), {});
});
