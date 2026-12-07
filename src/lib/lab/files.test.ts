import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  defaultFileFor,
  LAB_FILE_LIMITS,
  normalizeFileContent,
  renameForKind,
  validateFileName,
  validateLabFiles,
} from "./files";

const bash = (name: string, content = "echo ok") => ({
  content,
  kind: "bash" as const,
  name,
});

describe("validateFileName", () => {
  it("accepts simple names with the right extension", () => {
    assert.equal(validateFileName("setup.sh", "bash"), undefined);
    assert.equal(validateFileName("install-deps_2.bash", "bash"), undefined);
    assert.equal(validateFileName("config.ps1", "powershell"), undefined);
  });

  it("rejects traversal, paths and option-like names", () => {
    for (const name of [
      "../x.sh",
      "a/b.sh",
      "a\\b.sh",
      "..sh",
      "x..y.sh",
      "-rf.sh",
      ".hidden.sh",
      "/etc/passwd.sh",
      "x\0.sh",
      "with space.sh",
    ]) {
      assert.notEqual(validateFileName(name, "bash"), undefined, name);
    }
  });

  it("rejects reserved names and mismatched extensions", () => {
    assert.notEqual(validateFileName("main.tf", "bash"), undefined);
    assert.notEqual(validateFileName("terraform.tfstate", "bash"), undefined);
    assert.notEqual(validateFileName("setup.sh", "powershell"), undefined);
    assert.notEqual(validateFileName("setup.ps1", "bash"), undefined);
    assert.notEqual(validateFileName("", "bash"), undefined);
  });
});

describe("validateLabFiles", () => {
  it("flags duplicates ignoring case", () => {
    const { byIndex } = validateLabFiles([bash("a.sh"), bash("A.sh")]);
    assert.deepEqual([...byIndex.keys()], [1]);
  });

  it("enforces count and size limits", () => {
    const many = Array.from({ length: LAB_FILE_LIMITS.files + 1 }, (_, i) =>
      bash(`f${i}.sh`),
    );
    assert.equal(validateLabFiles(many).list.length, 1);

    const big = bash("big.sh", "x".repeat(LAB_FILE_LIMITS.fileBytes + 1));
    assert.equal(validateLabFiles([big]).byIndex.size, 1);

    const large = Array.from({ length: 5 }, (_, i) =>
      bash(`l${i}.sh`, "x".repeat(LAB_FILE_LIMITS.fileBytes)),
    );
    assert.equal(validateLabFiles(large).list.length, 1);
  });

  it("rejects NUL bytes in content", () => {
    assert.equal(validateLabFiles([bash("a.sh", "a\0b")]).byIndex.size, 1);
  });
});

describe("helpers", () => {
  it("normalizes bash line endings only", () => {
    assert.equal(normalizeFileContent(bash("a.sh", "a\r\nb\rc")), "a\nb\nc");
    assert.equal(
      normalizeFileContent({
        content: "a\r\nb",
        kind: "powershell",
        name: "a.ps1",
      }),
      "a\r\nb",
    );
  });

  it("renames the extension when the kind changes", () => {
    assert.equal(renameForKind("setup.sh", "powershell"), "setup.ps1");
    assert.equal(renameForKind("setup.ps1", "powershell"), "setup.ps1");
    assert.equal(renameForKind("setup", "bash"), "setup.sh");
  });

  it("proposes a unique default name", () => {
    assert.equal(defaultFileFor("bash").name, "setup.sh");
    assert.equal(defaultFileFor("bash", ["setup.sh"]).name, "setup-2.sh");
    assert.equal(defaultFileFor("powershell").name, "setup.ps1");
  });
});
