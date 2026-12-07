import assert from "node:assert/strict";
import { access, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { terraformEnvironment } from "./environment";
import { LocalTerraformExecutor } from "./local";
import { TerraformCommandError, type TerraformWorkspace } from "./types";

async function withLocalWorkspace(
  run: (workspace: TerraformWorkspace, directory: string) => Promise<void>,
) {
  const originalEnvironment = {
    DATABASE_URL: process.env.DATABASE_URL,
    TERRAFORM_WORKSPACE_DIR: process.env.TERRAFORM_WORKSPACE_DIR,
    VERCEL: process.env.VERCEL,
  };
  const directory = await mkdtemp(path.join(tmpdir(), "claas-terraform-test-"));
  process.env.DATABASE_URL = "postgres://test:test@localhost:5432/test";
  process.env.TERRAFORM_WORKSPACE_DIR = directory;
  process.env.VERCEL = "0";
  let workspace: null | TerraformWorkspace = null;

  try {
    workspace = await new LocalTerraformExecutor(1).createWorkspace();
    await run(workspace, directory);
  } finally {
    await workspace?.remove();
    await workspace?.close();
    await rm(directory, { force: true, recursive: true });
    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("local workspaces stream command output while capturing the result", async () => {
  await withLocalWorkspace(async (workspace) => {
    const streamed: string[] = [];
    const result = await workspace.execute(
      ["printf", "terraform-progress"],
      (stream, chunk) => {
        assert.equal(stream, "stdout");
        streamed.push(chunk);
      },
    );

    assert.equal(result.stdout, "terraform-progress");
    assert.equal(streamed.join(""), result.stdout);
  });
});

test("local workspace removal deletes the whole workspace directory", async () => {
  await withLocalWorkspace(async (workspace) => {
    await workspace.writeFile("main.tf", "# blueprint");
    await workspace.remove();
    await assert.rejects(access(workspace.rootPath));
  });
});

test("failed commands expose stdout and stderr", async () => {
  await withLocalWorkspace(async (workspace) => {
    await assert.rejects(
      workspace.execute(["sh", "-c", "echo out; echo err >&2; exit 3"]),
      (error: unknown) =>
        error instanceof TerraformCommandError &&
        error.stdout.trim() === "out" &&
        error.stderr.trim() === "err",
    );
  });
});

test("terraform environment never exposes application secrets", () => {
  const env = {
    AWS_ACCESS_KEY_ID: "aws",
    BETTER_AUTH_SECRET: "secret",
    DATABASE_URL: "postgres://secret",
    PATH: "/usr/bin",
    TF_LOG: "info",
  };

  assert.deepEqual(terraformEnvironment(env, { includeSystem: true }), {
    AWS_ACCESS_KEY_ID: "aws",
    PATH: "/usr/bin",
    TF_LOG: "info",
  });
  assert.deepEqual(terraformEnvironment(env, { includeSystem: false }), {
    AWS_ACCESS_KEY_ID: "aws",
    TF_LOG: "info",
  });
});

test("workspace rejects file names that could escape the root", async () => {
  await withLocalWorkspace(async (workspace, directory) => {
    for (const name of ["../escape.sh", "a/b.sh", "-rf", "x\0y", ""]) {
      await assert.rejects(workspace.writeFile(name, "x"), /inválido/, name);
      await assert.rejects(workspace.removeFile(name), /inválido/, name);
      await assert.rejects(workspace.readFile(name), /inválido/, name);
    }
    await assert.rejects(access(path.join(directory, "escape.sh")));
  });
});
