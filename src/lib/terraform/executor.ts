import type { Sandbox as VercelSandbox } from "@vercel/sandbox";

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { getEnv } from "@/config";

export type TerraformCommandResult = {
  stderr: string;
  stdout: string;
};

export interface TerraformExecutor {
  createWorkspace(): Promise<TerraformWorkspace>;
  readonly kind: "local" | "vercel";
}

export type TerraformOutputHandler = (
  stream: TerraformOutputStream,
  chunk: string,
) => void;

export type TerraformOutputStream = "stderr" | "stdout";

export interface TerraformWorkspace {
  close(): Promise<void>;
  execute(
    command: string,
    env: NodeJS.ProcessEnv,
    onOutput?: TerraformOutputHandler,
  ): Promise<TerraformCommandResult>;
  readFile(fileName: string): Promise<null | string>;
  remove(): Promise<void>;
  removeFile(fileName: string): Promise<void>;
  readonly rootPath: string;
  writeFile(fileName: string, contents: string): Promise<void>;
}

class LocalTerraformExecutor implements TerraformExecutor {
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
}

class LocalTerraformWorkspace implements TerraformWorkspace {
  constructor(readonly rootPath: string) {}

  async close() {}

  async execute(
    command: string,
    env: NodeJS.ProcessEnv,
    onOutput?: TerraformOutputHandler,
  ): Promise<TerraformCommandResult> {
    const [executable, ...args] = splitCommand(command);
    return new Promise((resolve, reject) => {
      const child = execFile(
        executable,
        args,
        {
          cwd: this.rootPath,
          env,
          maxBuffer: 20 * 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            reject(Object.assign(error, { stderr, stdout }));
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
      return await fs.readFile(path.join(this.rootPath, fileName), "utf-8");
    } catch (error) {
      if (isMissingFile(error)) return null;
      throw error;
    }
  }

  async remove(): Promise<void> {
    await fs.rm(this.rootPath, { force: true, recursive: true });
  }

  async removeFile(fileName: string): Promise<void> {
    await fs.rm(path.join(this.rootPath, fileName), { force: true });
  }

  async writeFile(fileName: string, contents: string): Promise<void> {
    await fs.writeFile(path.join(this.rootPath, fileName), contents, "utf-8");
  }
}

class VercelTerraformExecutor implements TerraformExecutor {
  readonly kind = "vercel" as const;

  constructor(private readonly deploymentId: number) {}

  async createWorkspace(): Promise<TerraformWorkspace> {
    const env = getEnv();
    const { Sandbox } = await import("@vercel/sandbox");
    const sandbox = await Sandbox.create({
      image: env.TERRAFORM_SANDBOX_IMAGE,
      name: `claas-${this.deploymentId}-${randomUUID()}`,
      persistent: false,
      resources: {
        vcpus: 1,
      },
      timeout: 15 * 60 * 1000,
    });
    const workspace = new VercelTerraformWorkspace(
      sandbox,
      `/tmp/claas-deployments/deployment-${this.deploymentId}`,
    );
    try {
      const result = await sandbox.runCommand("mkdir", [
        "-p",
        workspace.rootPath,
      ]);
      if (result.exitCode !== 0) {
        throw new Error(
          `Could not create Terraform workspace in Sandbox: ${await result.stderr()}`,
        );
      }
      return workspace;
    } catch (error) {
      await sandbox.stop();
      throw error;
    }
  }
}

class VercelTerraformWorkspace implements TerraformWorkspace {
  constructor(
    private readonly sandbox: VercelSandbox,
    readonly rootPath: string,
  ) {}

  async close(): Promise<void> {
    await this.sandbox.stop();
  }

  async execute(
    command: string,
    env: NodeJS.ProcessEnv,
  ): Promise<TerraformCommandResult> {
    const [cmd, ...args] = splitCommand(command);
    const result = await this.sandbox.runCommand({
      args,
      cmd,
      cwd: this.rootPath,
      env: terraformEnvironment(env),
    });
    const [stdout, stderr] = await Promise.all([
      result.stdout(),
      result.stderr(),
    ]);

    if (result.exitCode !== 0) {
      throw Object.assign(
        new Error(`Command exited with code ${result.exitCode}.`),
        { stderr, stdout },
      );
    }

    return { stderr, stdout };
  }

  async readFile(fileName: string): Promise<null | string> {
    const content = await this.sandbox.fs.readFile(this.filePath(fileName));
    if (content === null) return null;
    return content.toString();
  }

  async remove(): Promise<void> {
    await this.runFileCommand("rm", ["-rf", this.rootPath]);
  }

  async removeFile(fileName: string): Promise<void> {
    await this.runFileCommand("rm", ["-f", this.filePath(fileName)]);
  }

  async writeFile(fileName: string, contents: string): Promise<void> {
    await this.sandbox.fs.writeFile(this.filePath(fileName), contents);
  }

  private filePath(fileName: string): string {
    return path.posix.join(this.rootPath, fileName);
  }

  private async runFileCommand(cmd: string, args: string[]): Promise<void> {
    const result = await this.sandbox.runCommand({ args, cmd });
    if (result.exitCode !== 0) {
      throw new Error(
        `Sandbox ${cmd} failed with exit code ${result.exitCode}: ${await result.stderr()}`,
      );
    }
  }
}

export function getTerraformExecutor(deploymentId: number): TerraformExecutor {
  return process.env.VERCEL === "1"
    ? new VercelTerraformExecutor(deploymentId)
    : new LocalTerraformExecutor(deploymentId);
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function splitCommand(command: string): string[] {
  return command.trim().split(/\s+/);
}

function terraformEnvironment(env: NodeJS.ProcessEnv): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([key, value]) =>
        value !== undefined && /^(AWS_|ARM_|GOOGLE_|TF_|TERRAFORM_)/.test(key),
    ),
  ) as Record<string, string>;
}
