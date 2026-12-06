import assert from "node:assert/strict";
import { test } from "node:test";

import type { CloudCredentialRecord } from "./types";

import { terraformJsonWithCredentials } from "./provider-config";

function credential(
  values: Partial<CloudCredentialRecord> = {},
): CloudCredentialRecord {
  return {
    accessKeyId: null,
    id: "credential-id",
    isActive: true,
    name: "Test credential",
    organizationId: "organization-id",
    provider: "aws",
    region: "us-east-1",
    secretKey: null,
    sessionToken: null,
    subscriptionId: null,
    tenantId: null,
    ...values,
  };
}

test("AWS temporary credentials inject the session token into provider config", async () => {
  const sessionToken = "temporary-session-token";
  const configuration = JSON.parse(
    await terraformJsonWithCredentials(
      "{}",
      credential({
        accessKeyId: "ASIA1234567890EXAMPLE",
        secretKey: "temporary-secret",
        sessionToken,
      }),
    ),
  );

  assert.deepEqual(configuration.provider.aws[0], {
    access_key: "ASIA1234567890EXAMPLE",
    region: "us-east-1",
    secret_key: "temporary-secret",
    token: sessionToken,
  });
  assert.equal(configuration.output, undefined);
});

test("static AWS credentials do not add a session token", async () => {
  const configuration = JSON.parse(
    await terraformJsonWithCredentials(
      "{}",
      credential({
        accessKeyId: "AKIA1234567890EXAMPLE",
        secretKey: "static-secret",
      }),
    ),
  );

  assert.deepEqual(configuration.provider.aws[0], {
    access_key: "AKIA1234567890EXAMPLE",
    region: "us-east-1",
    secret_key: "static-secret",
  });
});

test("AWS session tokens are not injected into other providers", async () => {
  const configuration = JSON.parse(
    await terraformJsonWithCredentials(
      "{}",
      credential({
        provider: "azure",
        sessionToken: "temporary-session-token",
      }),
    ),
  );

  assert.deepEqual(configuration.provider.azurerm[0], { features: [{}] });
});
