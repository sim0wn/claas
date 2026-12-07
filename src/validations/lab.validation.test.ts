import assert from "node:assert/strict";
import { test } from "node:test";

import { saveLabValidation } from "./lab.validation";

const base = {
  blueprint: "resource {}",
  cloudCredentialId: "00000000-0000-4000-8000-000000000000",
  description: "d",
  difficulty: "standard",
  estimatedHourlyCost: "0",
  lessonId: "1",
  title: "Lab",
  ttlMinutes: "60",
};

function parse(files: string | undefined, isShared?: string) {
  return saveLabValidation.safeParse({ ...base, files, isShared });
}

test("files defaults to empty and isShared follows the checkbox", () => {
  const result = parse(undefined);
  assert.ok(result.success);
  assert.equal(result.data.files, undefined);
  assert.equal(result.data.isShared, false);
  const shared = parse(undefined, "true");
  assert.ok(shared.success && shared.data.isShared);
});

test("files accepts valid scripts", () => {
  const files = JSON.stringify([
    { content: "echo hi", kind: "bash", name: " setup.sh " },
  ]);
  const result = parse(files);
  assert.ok(result.success);
  assert.equal(result.data.files![0].name, "setup.sh");
});

test("files rejects malformed json and unsafe names", () => {
  assert.equal(parse("{nope").success, false);
  for (const name of ["../x.sh", "a/b.sh", "-x.sh", "main.tf", "x.ps1"]) {
    const files = JSON.stringify([{ content: "", kind: "bash", name }]);
    assert.equal(parse(files).success, false, name);
  }
  const dup = JSON.stringify([
    { content: "", kind: "bash", name: "a.sh" },
    { content: "", kind: "bash", name: "A.sh" },
  ]);
  assert.equal(parse(dup).success, false);
});
