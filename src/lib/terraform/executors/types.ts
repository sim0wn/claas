export type TerraformCommandResult = {
  stderr: string;
  stdout: string;
};

export interface TerraformExecutor {
  createWorkspace(): Promise<TerraformWorkspace>;
  /**
   * Verifica os pré-requisitos do executor (ex.: binário do Terraform).
   * Idempotente: pode ser chamado várias vezes sem custo adicional.
   */
  initialize(): Promise<void>;
  readonly kind: "local" | "vercel";
}

export type TerraformOutputHandler = (
  stream: TerraformOutputStream,
  chunk: string,
) => void;

export type TerraformOutputStream = "stderr" | "stdout";

export interface TerraformWorkspace {
  close(): Promise<void>;
  /** Executa `[executável, ...argumentos]` dentro do workspace. */
  execute(
    command: readonly string[],
    onOutput?: TerraformOutputHandler,
  ): Promise<TerraformCommandResult>;
  readFile(fileName: string): Promise<null | string>;
  remove(): Promise<void>;
  removeFile(fileName: string): Promise<void>;
  readonly rootPath: string;
  writeFile(fileName: string, contents: string): Promise<void>;
}

/** Falha na execução de um comando, preservando stdout/stderr. */
export class TerraformCommandError extends Error {
  constructor(
    message: string,
    readonly stdout: string = "",
    readonly stderr: string = "",
  ) {
    super(message);
    this.name = "TerraformCommandError";
  }
}

export class TerraformUnavailableError extends Error {
  constructor(kind: TerraformExecutor["kind"]) {
    super(
      kind === "vercel"
        ? "Terraform is not installed in the Vercel Sandbox image. Set TERRAFORM_SANDBOX_IMAGE to an image containing Terraform."
        : "Terraform is not installed on the deployment host.",
    );
    this.name = "TerraformUnavailableError";
  }
}

/**
 * Garante que um nome de arquivo fica na raiz do workspace: sem diretórios,
 * sem `..`, sem byte nulo e sem prefixo `-` (que viraria opção de `rm`).
 * Os nomes legítimos (`main.tf`, `terraform.tfstate`, scripts do laboratório)
 * são todos planos; qualquer outra coisa indica entrada não confiável.
 */
export function assertWorkspaceFileName(fileName: string): string {
  if (
    !fileName ||
    fileName.startsWith("-") ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("\0") ||
    fileName.includes("..")
  ) {
    throw new Error("Nome de arquivo inválido para o workspace.");
  }
  return fileName;
}
