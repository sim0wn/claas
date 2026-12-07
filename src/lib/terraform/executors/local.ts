import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

import { getEnv } from "@/config";

import { terraformEnvironment } from "./environment";
import {
  assertWorkspaceFileName,
  TerraformCommandError,
  type TerraformCommandResult,
  type TerraformExecutor,
  type TerraformOutputHandler,
  TerraformUnavailableError,
  type TerraformWorkspace,
} from "./types";

let terraformAvailability: null | Promise<void> = null;

class LocalTerraformWorkspace implements TerraformWorkspace {
  constructor(readonly rootPath: string) {}

  async close() {}

  execute(
    command: readonly string[],
    onOutput?: TerraformOutputHandler,
  ): Promise<TerraformCommandResult> {
    const [executable, ...args] = command;
    return new Promise((resolve, reject) => {
      const child = execFile(
        executable,
        args,
        {
          cwd: this.rootPath,
          env: terraformEnvironment(process.env, { includeSystem: true }),
          maxBuffer: 20 * 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            reject(new TerraformCommandError(error.message, stdout, stderr));
            return;
          }
          resolve({ stderr, stdout });
        },
      );
      child.stdout?.on("data", (chunk: Buffer) =>
        onOutput?.("stdout", chunk.toString()),
      );
      child.stderr?.on("data", (chunk: Buffer) =>
        onOutput?.("stderr", chunk.toString()),
      );
    });
  }

  async readFile(fileName: string): Promise<null | string> {
    try {
      return await fs.readFile(
        path.join(this.rootPath, assertWorkspaceFileName(fileName)),
        "utf-8",
      );
    } catch (error) {
      if (isMissingFile(error)) return null;
      throw error;
    }
  }

  async remove(): Promise<void> {
    await fs.rm(this.rootPath, { force: true, recursive: true });
  }

  async removeFile(fileName: string): Promise<void> {
    await fs.rm(path.join(this.rootPath, assertWorkspaceFileName(fileName)), {
      force: true,
    });
  }

  async writeFile(fileName: string, contents: string): Promise<void> {
    await fs.writeFile(
      path.join(this.rootPath, assertWorkspaceFileName(fileName)),
      contents,
      "utf-8",
    );
  }
}

export class LocalTerraformExecutor implements TerraformExecutor {
  readonly kind = "local" as const;

  constructor(private readonly deploymentId: number) {}

  async createWorkspace(): Promise<TerraformWorkspace> {
    const rootPath = path.join(
      getEnv().TERRAFORM_WORKSPACE_DIR,
      `deployment-${this.deploymentId}`,
    );
    await fs.mkdir(rootPath, { recursive: true });
    return new LocalTerraformWorkspace(rootPath);
  }

  /** Verifica o binário uma única vez por processo (falhas não ficam em cache). */
  initialize(): Promise<void> {
    terraformAvailability ??= probeTerraform().catch((error: unknown) => {
      terraformAvailability = null;
      throw error;
    });
    return terraformAvailability;
  }
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function probeTerraform(): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      "terraform",
      ["version"],
      { env: terraformEnvironment(process.env, { includeSystem: true }) },
      (error, _stdout, stderr) => {
        if (!error) return resolve();
        reject(
          isMissingFile(error)
            ? new TerraformUnavailableError("local")
            : new TerraformCommandError(error.message, "", stderr),
        );
      },
    );
  });
}
