import { and, eq, inArray } from "drizzle-orm";

import type { CostEstimate } from "@/lib/cost/types";

import { estimateAwsCosts } from "@/lib/cost/aws-adapter";
import { parseTerraformPlanResources } from "@/lib/cost/terraform-plan";
import { database } from "@/lib/database";
import { loadLabBlueprint } from "@/lib/lab/sync-blueprint";
import { loadLabFiles } from "@/lib/lab/sync-files";
import { createLogger } from "@/lib/logger";
import {
  cloudCredential as cloudCredentialTable,
  deploymentLog as deploymentLogTable,
  deploymentOutput as deploymentOutputTable,
  deployment as deploymentTable,
  lab as labTable,
} from "@/schema";

import type {
  CloudCredentialRecord,
  ProvisioningLogEvent,
  TerraformOutputRecord,
  TerraformRunResult,
} from "./types";

import {
  getTerraformExecutor,
  TerraformCommandError,
  type TerraformExecutor,
  type TerraformOutputHandler,
  type TerraformWorkspace,
} from "./executors";
import { extractOutputDescriptions, parseTerraformOutputs } from "./outputs";
import { createPlanProgressTracker } from "./plan-progress";
import { terraformJsonWithCredentials } from "./provider-config";

type DeploymentRecord = NonNullable<Awaited<ReturnType<typeof loadDeployment>>>;

type RunOptions = {
  /** Mensagem usada quando o comando não produz saída. */
  emptyMessage?: string;
  onOutput?: TerraformOutputHandler;
  /** Não registra "Executing"/resumo (o chamador faz o próprio log). */
  silent?: boolean;
};

type RunSummary = Omit<TerraformRunResult, "error">;

const log = createLogger("terraform");

const HEARTBEAT_INTERVAL_MS = 60_000;

/**
 * Orquestra o ciclo de vida do Terraform de uma implantação.
 *
 * Todo o registro de progresso passa por `run` (comandos) e `guard` (início,
 * falha e limpeza de cada fluxo); os fluxos só descrevem os passos.
 */
export class TerraformRunner {
  private costPlanReady = false;
  private credential: CloudCredentialRecord | null = null;
  private descriptions: Record<string, string> = {};
  private readonly executor: TerraformExecutor;
  private originalBlueprint: null | string = null;
  private readonly ready: Promise<void>;
  private workspace: null | TerraformWorkspace = null;

  constructor(private readonly deploymentId: number) {
    this.executor = getTerraformExecutor(deploymentId);
    // Verifica os pré-requisitos já na criação; o resultado é aguardado no início de cada fluxo.
    this.ready = this.executor.initialize();
    this.ready.catch(() => undefined);
  }

  async apply(): Promise<TerraformRunResult> {
    const reuseCostPlan = this.costPlanReady && this.workspace !== null;
    this.resetRunState(reuseCostPlan);

    return this.guard("apply", { keepWorkspaceOnSuccess: true }, async () => {
      const record = await this.loadRecord();
      await this.log(
        "plan",
        "Initializing deployment workspace and checking prerequisites...",
      );
      this.assertRunnable(record, { requireCredential: true });

      if (reuseCostPlan) {
        await this.log(
          "plan",
          "Reusing the refreshed Terraform plan used for cost estimation.",
          "success",
        );
      } else {
        await this.prepareWorkspace(record, "plan");
        await this.initAndPlan();
      }

      await this.run("apply", ["apply", "-no-color", "tfplan"]);
      await this.captureOutputs();
      const tfState = await this.readState();
      await this.log(
        "ready",
        "Terraform apply completed and outputs were stored.",
        "success",
      );
      await this.updateDeployment({ status: "running", tfState });
      return { status: "running", success: true, tfState };
    });
  }

  async destroy(): Promise<TerraformRunResult> {
    this.resetRunState();

    return this.guard(
      "destroy",
      { keepWorkspaceOnSuccess: false },
      async () => {
        const record = await this.loadRecord();
        await this.log(
          "destroy",
          "Initiating resource teardown (terraform destroy)...",
          "warning",
        );
        this.assertRunnable(record);

        await this.prepareWorkspace(record, "destroy");
        await this.run("init", ["init", "-no-color"]);
        await this.run("destroy", ["destroy", "-auto-approve", "-no-color"], {
          emptyMessage: "All cloud resources destroyed successfully.",
        });
        await this.updateDeployment({
          destroyedAt: new Date(),
          status: "destroyed",
          stoppedAt: new Date(),
        });
        return { status: "destroyed", success: true };
      },
    );
  }

  async discardCostEstimate(): Promise<void> {
    if (!this.costPlanReady) return;
    await this.finishWorkspace(true);
  }

  async estimateCost(ttlMinutes: number): Promise<CostEstimate | null> {
    await this.discardCostEstimate();
    this.resetRunState();
    const record = await loadDeployment(this.deploymentId);
    if (!record?.lab.blueprintId) return null;
    this.credential = record.credential;
    await this.log(
      "estimate",
      "Estimating deployment cost before provisioning...",
    );

    if (this.credential?.provider !== "aws") {
      await this.log(
        "estimate",
        "AWS pricing is unavailable for this credential; using the lab cost fallback.",
      );
      return null;
    }

    const stopHeartbeat = this.startHeartbeat();
    let reuseForApply = false;
    try {
      await this.ready;
      await this.prepareWorkspace(record, "estimate");
      await this.initAndPlan();

      const { stdout } = await this.run(
        "estimate",
        ["show", "-json", "tfplan"],
        { silent: true },
      );
      const estimate = estimateAwsCosts({
        region: this.credential.region ?? "us-east-1",
        resources: parseTerraformPlanResources(JSON.parse(stdout)),
        ttlMinutes,
      });
      reuseForApply = this.executor.kind === "local";
      this.costPlanReady = reuseForApply;
      return estimate;
    } catch (error) {
      const message = this.describe(error);
      log.warn(
        { deploymentId: this.deploymentId, err: error },
        "cost estimation failed",
      );
      await this.safely(() =>
        this.log(
          "estimate",
          `Cost estimation failed; using the lab cost fallback: ${message}`,
          "error",
        ),
      );
      throw new Error(message);
    } finally {
      stopHeartbeat();
      if (!reuseForApply) await this.finishWorkspace(true);
    }
  }

  private assertRunnable(
    record: DeploymentRecord,
    { requireCredential = false } = {},
  ): void {
    if (!record.lab.blueprintId) {
      throw new Error("O laboratório não possui um blueprint Terraform.");
    }
    if (requireCredential && record.lab.cloudCredentialId && !this.credential) {
      throw new Error(
        "A credencial de nuvem configurada está ausente ou inativa.",
      );
    }
  }

  private async captureOutputs(): Promise<void> {
    const result = await this.run("output", ["output", "-json"], {
      silent: true,
    });
    const outputs = parseTerraformOutputs(result.stdout, {
      descriptions: this.descriptions,
      sessionToken: this.credential?.sessionToken,
    });
    await persistTerraformOutputs(this.deploymentId, outputs);
    await this.log(
      "output",
      outputs.length > 0
        ? `Captured ${outputs.length} Terraform outputs.`
        : summarizeTerraformOutput(result.stderr) ||
            "No Terraform outputs declared.",
      "success",
    );
  }

  /** Mensagem segura para log: resumo do erro sem segredos da credencial. */
  private describe(error: unknown): string {
    return this.sanitize(terraformErrorMessage(error));
  }

  private async finishWorkspace(remove = false): Promise<void> {
    const workspace = this.workspace;
    this.costPlanReady = false;
    if (!workspace) return;
    this.workspace = null;

    try {
      if (remove) {
        await workspace.remove();
      } else if (this.originalBlueprint !== null) {
        // main.tf.json contém as credenciais: devolve o blueprint original.
        await workspace.removeFile("main.tf.json");
        await workspace.writeFile("main.tf", this.originalBlueprint);
      }
    } finally {
      await workspace.close();
    }
  }

  /**
   * Executa um fluxo (apply/destroy) com tratamento único de falha: log no
   * banco (para o aluno), log estruturado no servidor, preservação do tfstate,
   * status `failed` e limpeza do workspace.
   */
  private async guard(
    flow: "apply" | "destroy",
    { keepWorkspaceOnSuccess }: { keepWorkspaceOnSuccess: boolean },
    work: () => Promise<RunSummary>,
  ): Promise<TerraformRunResult> {
    const stopHeartbeat = this.startHeartbeat();
    let result: TerraformRunResult;
    let succeeded = false;

    try {
      await this.ready;
      result = await work();
      succeeded = true;
    } catch (error) {
      const message = this.describe(error);
      log.error(
        { deploymentId: this.deploymentId, err: error, flow },
        "terraform flow failed",
      );
      await this.safely(async () => {
        await this.log("error", `Terraform error: ${message}`, "error");
        await this.persistStateAfterFailure();
        await this.updateDeployment({ status: "failed" });
      });
      result = { error: message, status: "failed", success: false };
    }

    try {
      await this.finishWorkspace(!(succeeded && keepWorkspaceOnSuccess));
    } catch (error) {
      const message = this.describe(error);
      log.error(
        { deploymentId: this.deploymentId, err: error, flow },
        "terraform workspace cleanup failed",
      );
      await this.safely(async () => {
        await this.log(
          "error",
          `Workspace cleanup failed: ${message}`,
          "error",
        );
        await this.updateDeployment({ status: "failed" });
      });
      result = { error: message, status: "failed", success: false };
    } finally {
      stopHeartbeat();
    }
    return result;
  }

  private async initAndPlan(): Promise<void> {
    await this.run("init", ["init", "-no-color"]);

    // O Sandbox não transmite saída em tempo real; só o executor local acompanha o progresso.
    const tracker =
      this.executor.kind === "local"
        ? createPlanProgressTracker((message) =>
            this.log("plan", message).catch((error: unknown) => {
              log.error(
                { deploymentId: this.deploymentId, err: error },
                "failed to persist plan progress",
              );
            }),
          )
        : null;
    try {
      await this.run("plan", ["plan", "-no-color", "-out=tfplan"], {
        onOutput: tracker?.onOutput,
      });
    } finally {
      tracker?.stop();
    }
  }

  private async loadRecord(): Promise<DeploymentRecord> {
    const record = await loadDeployment(this.deploymentId);
    if (!record) throw new Error("Deployment record not found in database.");
    this.credential = record.credential;
    return record;
  }

  private async log(
    phase: string,
    message: string,
    status: ProvisioningLogEvent["status"] = "info",
  ): Promise<void> {
    await database.insert(deploymentLogTable).values({
      deploymentId: this.deploymentId,
      message: this.sanitize(message),
      phase,
      status,
      timestamp: new Date(),
    });
  }

  private async persistStateAfterFailure(): Promise<void> {
    if (!this.workspace) return;
    try {
      const tfState = await this.workspace.readFile("terraform.tfstate");
      // Preserva recursos parcialmente criados/destruídos para o próximo destroy.
      if (tfState?.trim()) await this.updateDeployment({ tfState });
    } catch (error) {
      log.error(
        { deploymentId: this.deploymentId, err: error },
        "failed to preserve terraform state after failure",
      );
    }
  }

  private async prepareWorkspace(
    record: DeploymentRecord,
    phase: string,
  ): Promise<void> {
    const blueprint = (await loadLabBlueprint(record.lab.id)) ?? "";
    const files = await loadLabFiles(record.lab.id);
    const workspace = await this.executor.createWorkspace();
    this.workspace = workspace;
    this.originalBlueprint = blueprint;

    await workspace.writeFile("main.tf", blueprint);
    for (const file of files) {
      await workspace.writeFile(file.name, file.content);
    }
    if (record.deployment.tfState) {
      await workspace.writeFile("terraform.tfstate", record.deployment.tfState);
    } else {
      await workspace.removeFile("terraform.tfstate");
    }

    const configuration = await terraformJsonWithCredentials(
      blueprint,
      this.credential,
    );
    this.descriptions = extractOutputDescriptions(JSON.parse(configuration));
    await workspace.removeFile("main.tf");
    await workspace.writeFile("main.tf.json", configuration);

    await this.log(
      phase,
      this.credential
        ? `Using cloud credential "${this.credential.name}" (${this.credential.provider.toUpperCase()}, ${this.credential.region ?? "default region"}).`
        : "No cloud credential configured — relying on ambient host credentials (instance role / workload identity).",
    );
  }

  private async readState(): Promise<string> {
    return (await this.workspace?.readFile("terraform.tfstate")) ?? "";
  }

  private resetRunState(preserveWorkspace = false): void {
    this.credential = null;
    this.descriptions = {};
    if (!preserveWorkspace) {
      this.costPlanReady = false;
      this.originalBlueprint = null;
      this.workspace = null;
    }
  }

  /**
   * Executa `terraform <args>` no workspace, registrando início e resumo.
   * Erros são propagados para o `guard`/chamador, que centraliza o log da falha.
   */
  private async run(
    phase: string,
    args: string[],
    { emptyMessage = "Completed.", onOutput, silent = false }: RunOptions = {},
  ) {
    if (!this.workspace) {
      throw new Error("Terraform workspace has not been initialized.");
    }
    if (!silent)
      await this.log(phase, `Executing: terraform ${args.join(" ")}`);
    const result = await this.workspace.execute(
      ["terraform", ...args],
      onOutput,
    );
    if (!silent) {
      await this.log(
        phase,
        summarizeTerraformOutput(result.stdout || result.stderr) ||
          emptyMessage,
        "success",
      );
    }
    return result;
  }

  /** Falhas ao registrar a própria falha não podem mascarar o erro original. */
  private async safely(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
    } catch (error) {
      log.error(
        { deploymentId: this.deploymentId, err: error },
        "failed to record terraform failure",
      );
    }
  }

  private sanitize(message: string): string {
    return [
      this.credential?.accessKeyId,
      this.credential?.secretKey,
      this.credential?.sessionToken,
      this.credential?.subscriptionId,
      this.credential?.tenantId,
    ]
      .filter((value): value is string => Boolean(value && value.length > 3))
      .reduce(
        (sanitized, secret) => sanitized.split(secret).join("[REDACTED]"),
        message,
      );
  }

  /** Mantém `updatedAt` atualizado para que a recuperação não marque o fluxo como travado. */
  private startHeartbeat(): () => void {
    const interval = setInterval(() => {
      void database
        .update(deploymentTable)
        .set({ updatedAt: new Date() })
        .where(
          and(
            eq(deploymentTable.id, this.deploymentId),
            inArray(deploymentTable.status, [
              "destroying",
              "pending",
              "provisioning",
            ]),
          ),
        )
        .catch((error: unknown) => {
          log.error(
            { deploymentId: this.deploymentId, err: error },
            "failed to update provisioning heartbeat",
          );
        });
    }, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(interval);
  }

  private async updateDeployment(
    values: Partial<typeof deploymentTable.$inferInsert>,
  ): Promise<void> {
    await database
      .update(deploymentTable)
      .set(values)
      .where(eq(deploymentTable.id, this.deploymentId));
  }
}

async function loadDeployment(deploymentId: number) {
  const [record] = await database
    .select()
    .from(deploymentTable)
    .innerJoin(labTable, eq(labTable.id, deploymentTable.labId))
    .leftJoin(
      cloudCredentialTable,
      eq(cloudCredentialTable.id, labTable.cloudCredentialId),
    )
    .where(eq(deploymentTable.id, deploymentId));
  if (!record) return null;
  return {
    credential: record.CloudCredential?.isActive
      ? record.CloudCredential
      : null,
    deployment: record.Deployment,
    lab: record.Lab,
  };
}

async function persistTerraformOutputs(
  deploymentId: number,
  outputs: TerraformOutputRecord[],
): Promise<void> {
  await database
    .delete(deploymentOutputTable)
    .where(eq(deploymentOutputTable.deploymentId, deploymentId));
  if (outputs.length === 0) return;
  await database.insert(deploymentOutputTable).values(
    outputs.map((output) => ({
      deploymentId,
      description: output.description ?? null,
      key: output.key,
      sensitive: output.sensitive,
      type: output.type,
      value: output.value,
    })),
  );
}

function summarizeTerraformOutput(output: string): string {
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-3)
    .join(" ")
    .slice(0, 500);
}

function terraformErrorMessage(error: unknown): string {
  if (error instanceof TerraformCommandError) {
    return summarizeTerraformOutput(
      error.stderr || error.stdout || error.message,
    );
  }
  if (error instanceof Error) return summarizeTerraformOutput(error.message);
  return String(error);
}
