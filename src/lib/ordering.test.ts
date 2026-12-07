import assert from "node:assert/strict";
import { test } from "node:test";

import { hasSameIds } from "./ordering";

test("accepts any permutation of the current ids", () => {
  assert.equal(hasSameIds([1, 2, 3], [3, 1, 2]), true);
});

test("rejects missing, extra and foreign ids", () => {
  assert.equal(hasSameIds([1, 2, 3], [1, 2]), false);
  assert.equal(hasSameIds([1, 2], [1, 2, 3]), false);
  assert.equal(hasSameIds([1, 2, 3], [1, 2, 9]), false);
});

test("rejects repeated ids even when the length matches", () => {
  assert.equal(hasSameIds([1, 2, 3], [1, 1, 2]), false);
});
