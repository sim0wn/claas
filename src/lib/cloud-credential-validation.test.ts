import assert from "node:assert/strict";
import { test } from "node:test";

import { isMissingAwsSessionToken } from "./cloud-credential-validation";

test("temporary AWS access keys require a session token", () => {
  assert.equal(isMissingAwsSessionToken("ASIA1234567890EXAMPLE", null), true);
  assert.equal(
    isMissingAwsSessionToken("ASIA1234567890EXAMPLE", "session-token"),
    false,
  );
  assert.equal(isMissingAwsSessionToken("AKIA1234567890EXAMPLE", null), false);
});
