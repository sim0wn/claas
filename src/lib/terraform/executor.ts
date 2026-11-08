import { exec } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { getEnv } from "@/config";

const execAsync = promisify(exec);

export type TerraformCommandResult = {
  stderr: string;
  stdout: string;
};

export type TerraformExecutor = {
  readonly configured: boolean;
  execute(
    command: string,
    input: TerraformExecutorInput,
  ): Promise<TerraformCommandResult>;
  readonly kind: "local" | "vercel";
};

export type TerraformExecutorInput = {
  deploymentId?: number;
  env: NodeJS.ProcessEnv;
  workspaceDir: string;
};

type RemoteTerraformResponse = Partial<TerraformCommandResult> & {
  error?: string;
};

class LocalTerraformExecutor implements TerraformExecutor {
  readonly configured = true;
  readonly kind = "local" as const;

  async execute(
    command: string,
    input: TerraformExecutorInput,
  ): Promise<TerraformCommandResult> {
    return execAsync(command, {
      cwd: input.workspaceDir,
      env: input.env,
      maxBuffer: 20 * 1024 * 1024,
    });
  }
}

class VercelTerraformExecutor implements TerraformExecutor {
  readonly kind = "vercel" as const;
  get configured() {
    return Boolean(this.endpoint);
  }

  private readonly endpoint: string | undefined;

  private readonly token: string | undefined;

  constructor() {
    const env = getEnv();
    this.endpoint = env.TERRAFORM_EXECUTOR_URL;
    this.token = env.TERRAFORM_EXECUTOR_TOKEN;
  }

  async execute(
    command: string,
    input: TerraformExecutorInput,
  ): Promise<TerraformCommandResult> {
    if (!this.endpoint) {
      throw new Error(
        "Terraform remoto não configurado na Vercel. Defina TERRAFORM_EXECUTOR_URL apontando para um executor Terraform compatível.",
      );
    }
    if (!input.deploymentId) {
      throw new Error(
        "Terraform remoto exige um deploymentId para manter um workspace idempotente.",
      );
    }

    const files = await readWorkspaceFiles(input.workspaceDir);
    const response = await fetch(this.endpoint, {
      body: JSON.stringify({
        command,
        deploymentId: input.deploymentId,
        env: terraformEnvironment(input.env),
        files,
      }),
      headers: {
        "content-type": "application/json",
        ...(this.token
          ? { authorization: ["Bearer", this.token].join(" ") }
          : {}),
      },
      method: "POST",
    });

    const body = (await response.json().catch(() => null)) as
      | null
      | RemoteTerraformResponse;
    if (!response.ok) {
      throw new Error(
        `Executor Terraform remoto respondeu ${response.status}: ${
          body && "error" in body && body.error
            ? body.error
            : response.statusText
        }`,
      );
    }
    if (!body || typeof body.stdout !== "string") {
      throw new Error(
        "Executor Terraform remoto retornou uma resposta inválida; esperado JSON com stdout e stderr.",
      );
    }

    return {
      stderr: body.stderr ?? "",
      stdout: body.stdout,
    };
  }
}

export function getTerraformExecutor(): TerraformExecutor {
  return process.env.VERCEL === "1"
    ? new VercelTerraformExecutor()
    : new LocalTerraformExecutor();
}

async function readWorkspaceFiles(
  workspaceDir: string,
): Promise<Record<string, string>> {
  const entries = await fs.readdir(workspaceDir, { withFileTypes: true });
  const files: Record<string, string> = {};
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filePath = path.join(workspaceDir, entry.name);
    files[entry.name] = (await fs.readFile(filePath)).toString("base64");
  }
  return files;
}

function terraformEnvironment(
  env: NodeJS.ProcessEnv,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([key, value]) =>
        value !== undefined &&
        /^(AWS_|ARM_|GOOGLE_|TF_|TERRAFORM_)/.test(key),
    ),
  ) as Record<string, string>;
}
