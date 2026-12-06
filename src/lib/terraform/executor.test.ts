import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { getTerraformExecutor, type TerraformWorkspace } from "./executor";

test("local Terraform workspaces stream command output while capturing the result", async () => {
  const originalEnvironment = {
    DATABASE_URL: process.env.DATABASE_URL,
    TERRAFORM_WORKSPACE_DIR: process.env.TERRAFORM_WORKSPACE_DIR,
    VERCEL: process.env.VERCEL,
  };
  const workspaceDirectory = await mkdtemp(
    path.join(tmpdir(), "claas-terraform-test-"),
  );
  process.env.DATABASE_URL = "postgres://test:test@localhost:5432/test";
  process.env.TERRAFORM_WORKSPACE_DIR = workspaceDirectory;
  process.env.VERCEL = "0";
  let workspace: null | TerraformWorkspace = null;

  try {
    workspace = await getTerraformExecutor(1).createWorkspace();
    const streamed: string[] = [];
    const result = await workspace.execute(
      "printf terraform-progress",
      process.env,
      (stream, chunk) => {
        assert.equal(stream, "stdout");
        streamed.push(chunk);
      },
    );

    assert.equal(result.stdout, "terraform-progress");
    assert.equal(streamed.join(""), result.stdout);
  } finally {
    await workspace?.remove();
    await workspace?.close();
    await rm(workspaceDirectory, { force: true, recursive: true });
    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
