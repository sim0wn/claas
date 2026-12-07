import { Sandbox } from "@vercel/sandbox";
import { randomUUID } from "node:crypto";
import path from "node:path";

import { getEnv } from "@/config";

import { terraformEnvironment } from "./environment";
import {
  assertWorkspaceFileName,
  TerraformCommandError,
  type TerraformCommandResult,
  type TerraformExecutor,
  TerraformUnavailableError,
  type TerraformWorkspace,
} from "./types";

class VercelTerraformWorkspace implements TerraformWorkspace {
  constructor(
    private readonly sandbox: Sandbox,
    readonly rootPath: string,
  ) {}

  async close(): Promise<void> {
    await this.sandbox.stop();
  }

  async execute(command: readonly string[]): Promise<TerraformCommandResult> {
    const [cmd, ...args] = command;
    const result = await this.sandbox.runCommand({
      args,
      cmd,
      cwd: this.rootPath,
      env: terraformEnvironment(process.env, {
        includeSystem: false,
      }) as Record<string, string>,
    });
    const [stdout, stderr] = await Promise.all([
      result.stdout(),
      result.stderr(),
    ]);
    if (result.exitCode !== 0) {
      throw new TerraformCommandError(
        `Command exited with code ${result.exitCode}.`,
        stdout,
        stderr,
      );
    }
    return { stderr, stdout };
  }

  async readFile(fileName: string): Promise<null | string> {
    const content = await this.sandbox.fs.readFile(this.filePath(fileName));
    return content === null ? null : content.toString();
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
    return path.posix.join(this.rootPath, assertWorkspaceFileName(fileName));
  }

  private async runFileCommand(cmd: string, args: string[]): Promise<void> {
    const result = await this.sandbox.runCommand({ args, cmd });
    if (result.exitCode !== 0) {
      throw new TerraformCommandError(
        `Sandbox ${cmd} failed with exit code ${result.exitCode}.`,
        "",
        await result.stderr(),
      );
    }
  }
}

export class VercelTerraformExecutor implements TerraformExecutor {
  readonly kind = "vercel" as const;

  constructor(private readonly deploymentId: number) {}

  /**
   * Cria o Sandbox e confirma, antes de devolver o workspace, que o Terraform
   * existe na imagem. Nenhum comando do fluxo roda antes dessa verificação.
   */
  async createWorkspace(): Promise<TerraformWorkspace> {
    const sandbox = await Sandbox.create({
      image: getEnv().TERRAFORM_SANDBOX_IMAGE,
      name: `claas-${this.deploymentId}-${randomUUID()}`,
      persistent: false,
      resources: { vcpus: 1 },
      timeout: 15 * 60 * 1000,
    });
    const workspace = new VercelTerraformWorkspace(
      sandbox,
      `/tmp/claas-deployments/deployment-${this.deploymentId}`,
    );
    try {
      const mkdir = await sandbox.runCommand("mkdir", [
        "-p",
        workspace.rootPath,
      ]);
      if (mkdir.exitCode !== 0) {
        throw new TerraformCommandError(
          "Could not create Terraform workspace in Sandbox.",
          "",
          await mkdir.stderr(),
        );
      }
      const version = await sandbox.runCommand("terraform", ["version"]);
      if (version.exitCode !== 0) throw new TerraformUnavailableError("vercel");
      return workspace;
    } catch (error) {
      await sandbox.stop();
      throw error;
    }
  }

  /** A disponibilidade do Terraform é verificada ao criar o Sandbox. */
  async initialize(): Promise<void> {}
}
