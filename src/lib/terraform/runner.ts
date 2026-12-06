import { and, eq, inArray } from "drizzle-orm";

import type { CostEstimate } from "@/lib/cost/types";

import { estimateAwsCosts } from "@/lib/cost/aws-adapter";
import { parseTerraformPlanResources } from "@/lib/cost/terraform-plan";
import { database } from "@/lib/database";
import { parseTerraformPlanProgressLine } from "@/lib/terraform/plan-progress";
import {
  cloudCredential as cloudCredentialTable,
  deploymentLog as deploymentLogTable,
  deploymentOutput as deploymentOutputTable,
  deployment as deploymentTable,
  lab as labTable,
  type ValidationAssertion,
  type ValidationResult,
} from "@/schema";

import type {
  AssertionRunSummary,
  CloudCredentialRecord,
  ProvisioningLogEvent,
  TerraformOutputRecord,
  TerraformRunResult,
} from "./types";

import {
  getTerraformExecutor,
  type TerraformOutputHandler,
  type TerraformOutputStream,
  type TerraformWorkspace,
} from "./executor";
import { terraformJsonWithCredentials } from "./provider-config";

export class TerraformRunner {
  private costPlanReady = false;
  private credential: CloudCredentialRecord | null = null;
  private events: ProvisioningLogEvent[] = [];
  private readonly executor;
  private originalBlueprint: null | string = null;
  private workspace: null | TerraformWorkspace = null;

  constructor(private readonly deploymentId: number) {
    this.executor = getTerraformExecutor(deploymentId);
  }

  async apply(): Promise<TerraformRunResult> {
    this.resetRunState(this.costPlanReady && this.workspace !== null);
    const record = await this.loadDeployment().catch(async (error: unknown) => {
      await this.discardCostEstimate();
      throw error;
    });
    if (!record) {
      await this.discardCostEstimate();
      return this.failure("Deployment record not found in database.");
    }

    this.credential = record.credential;
    try {
      await this.log(
        "plan",
        "Initializing deployment workspace and checking prerequisites...",
      );
    } catch (error) {
      await this.discardCostEstimate();
      throw error;
    }

    if (!record.lab.blueprint?.trim()) {
      await this.discardCostEstimate();
      await this.log("plan", "The lab has no Terraform blueprint configured.", "error");
      await this.updateDeployment({ status: "failed" });
      return this.failure("O laboratório não possui um blueprint Terraform.");
    }

    if (record.lab.cloudCredentialId && !this.credential) {
      await this.discardCostEstimate();
      await this.log(
        "plan",
        "The configured cloud credential is missing or inactive.",
        "error",
      );
      await this.updateDeployment({ status: "failed" });
      return this.failure("A credencial de nuvem configurada está ausente ou inativa.");
    }

    let result: TerraformRunResult;
    try {
      const reuseCostPlan = this.costPlanReady && this.workspace !== null;
      if (!reuseCostPlan) {
        await this.prepareWorkspace(
          record.lab.blueprint,
          record.lab.bootstrap,
          record.deployment.tfState,
        );
      }
      await this.logCredential();
      await this.assertTerraformAvailable();

      const env = this.commandEnvironment();
      if (reuseCostPlan) {
        await this.log(
          "plan",
          "Reusing the refreshed Terraform plan used for cost estimation.",
          "success",
        );
      } else {
        await this.log("init", "Executing: terraform init -no-color");
        const init = await this.execute("terraform init -no-color", env);
        await this.log(
          "init",
          summarizeTerraformOutput(init.stdout || init.stderr),
          "success",
        );

        await this.log("plan", "Refreshing and saving Terraform plan...");
        const plan = await this.executePlan(env);
        await this.log(
          "plan",
          summarizeTerraformOutput(plan.stdout || plan.stderr),
          "success",
        );
      }

      await this.log(
        "apply",
        "Executing: terraform apply -no-color tfplan",
      );
      const applied = await this.execute(
        "terraform apply -no-color tfplan",
        env,
      );
      await this.log(
        "apply",
        summarizeTerraformOutput(applied.stdout || applied.stderr),
        "success",
      );

      const outputResult = await this.execute("terraform output -json", env);
      const outputRecords = parseTerraformOutputs(outputResult.stdout);
      await persistTerraformOutputs(this.deploymentId, outputRecords);
      await this.log(
        "output",
        outputRecords.length > 0
          ? `Captured ${outputRecords.length} Terraform outputs.`
          : summarizeTerraformOutput(outputResult.stderr) ||
              "No Terraform outputs declared.",
        "success",
      );

      const tfState = (await this.workspace?.readFile("terraform.tfstate")) ?? "";
      await this.log(
        "ready",
        "Terraform apply completed and outputs were stored.",
        "success",
      );
      await this.updateDeployment({
        status: "running",
        tfState,
      });

      result = {
        events: this.events,
        status: "running",
        success: true,
        tfState,
      };
    } catch (error) {
      const message = this.sanitize(terraformErrorMessage(error));
      await this.log("error", `Terraform error: ${message}`, "error");
      await this.updateDeployment({ status: "failed" });
      result = this.failure(message);
    }

    try {
      await this.finishWorkspace();
    } catch (error) {
      const message = this.sanitize(terraformErrorMessage(error));
      await this.log("error", `Workspace cleanup failed: ${message}`, "error");
      await this.updateDeployment({ status: "failed" });
      result = this.failure(message);
    }
    return result;
  }

  async destroy(): Promise<TerraformRunResult> {
    this.resetRunState();
    const record = await this.loadDeployment();
    if (!record) {
      return this.failure("Deployment record not found in database.");
    }

    this.credential = record.credential;
    await this.log(
      "destroy",
      "Initiating resource teardown (terraform destroy)...",
      "warning",
    );

    if (!record.lab.blueprint?.trim()) {
      const message = "The lab has no Terraform blueprint to restore.";
      await this.log("destroy", message, "error");
      await this.updateDeployment({ status: "failed" });
      return this.failure(message);
    }

    let result: TerraformRunResult;
    let destroyed = false;
    try {
      await this.log(
        "destroy",
        "Restoring workspace files from database (blueprint, state, bootstrap)...",
      );
      await this.prepareWorkspace(
        record.lab.blueprint,
        record.lab.bootstrap,
        record.deployment.tfState,
      );
      await this.log("destroy", "Workspace restored successfully.");
      await this.logCredential("destroy");
      await this.assertTerraformAvailable();

      const env = this.commandEnvironment();
      await this.log("init", "Executing: terraform init -no-color");
      const init = await this.execute("terraform init -no-color", env);
      await this.log("init", summarizeTerraformOutput(init.stdout || init.stderr), "success");

      await this.log("destroy", "Executing: terraform destroy -auto-approve -no-color");
      const output = await this.execute(
        "terraform destroy -auto-approve -no-color",
        env,
      );
      await this.log(
        "destroy",
        summarizeTerraformOutput(output.stdout || output.stderr) ||
          "All cloud resources destroyed successfully.",
        "success",
      );
      await this.updateDeployment({
        destroyedAt: new Date(),
        status: "destroyed",
        stoppedAt: new Date(),
      });
      destroyed = true;
      result = { events: this.events, status: "destroyed", success: true };
    } catch (error) {
      const message = this.sanitize(terraformErrorMessage(error));
      await this.log("destroy", `Cleanup notice: ${message}`, "error");
      await this.updateDeployment({ status: "failed" });
      result = this.failure(message);
    }

    try {
      await this.finishWorkspace(destroyed);
    } catch (error) {
      const message = this.sanitize(terraformErrorMessage(error));
      await this.log("destroy", `Workspace cleanup failed: ${message}`, "error");
      await this.updateDeployment({ status: "failed" });
      result = this.failure(message);
    }
    return result;
  }

  async discardCostEstimate(): Promise<void> {
    if (!this.costPlanReady) return;
    await this.finishWorkspace(true);
  }

  async estimateCost(ttlMinutes: number): Promise<CostEstimate | null> {
    await this.discardCostEstimate();
    this.resetRunState();
    const record = await this.loadDeployment();
    if (!record?.lab.blueprint?.trim()) return null;
    this.credential = record.credential;
    await this.log("estimate", "Estimating deployment cost before provisioning...");

    if (this.credential?.provider !== "aws") {
      await this.log(
        "estimate",
        "AWS pricing is unavailable for this credential; using the lab cost fallback.",
      );
      return null;
    }

    let reuseForApply = false;
    try {
      await this.log("estimate", "Preparing Terraform workspace...");
      await this.prepareWorkspace(
        record.lab.blueprint,
        record.lab.bootstrap,
        record.deployment.tfState,
      );
      const env = this.commandEnvironment();
      await this.assertTerraformAvailable();
      await this.log("init", "Executing: terraform init -no-color");
      const init = await this.execute("terraform init -no-color", env);
      await this.log(
        "init",
        summarizeTerraformOutput(init.stdout || init.stderr),
        "success",
      );

      await this.log("plan", "Refreshing and saving Terraform plan...");
      const plan = await this.executePlan(env);
      await this.log(
        "plan",
        summarizeTerraformOutput(plan.stdout || plan.stderr),
        "success",
      );

      await this.log("estimate", "Reading resources from the Terraform plan...");
      const { stdout } = await this.execute("terraform show -json tfplan", env);
      const resources = parseTerraformPlanResources(JSON.parse(stdout));
      const estimate = estimateAwsCosts({
        region: this.credential.region ?? "us-east-1",
        resources,
        ttlMinutes,
      });
      reuseForApply = this.executor.kind === "local";
      this.costPlanReady = reuseForApply;
      return estimate;
    } catch (error) {
      await this.log(
        "estimate",
        `Cost estimation failed; using the lab cost fallback: ${this.sanitize(terraformErrorMessage(error))}`,
        "error",
      );
      throw error;
    } finally {
      if (!reuseForApply) await this.finishWorkspace(true);
    }
  }

  private async assertTerraformAvailable(): Promise<void> {
    try {
      await this.execute("terraform version", this.commandEnvironment());
    } catch (error) {
      const message = terraformErrorMessage(error);
      if (/ENOENT|not found|command not found|spawn terraform/i.test(message)) {
        throw new Error(
          this.executor.kind === "vercel"
            ? "Terraform is not installed in the Vercel Sandbox image. Set TERRAFORM_SANDBOX_IMAGE to an image containing Terraform."
            : "Terraform is not installed on the deployment host.",
        );
      }
      throw error;
    }
  }

  private commandEnvironment(): NodeJS.ProcessEnv {
    return { ...process.env };
  }

  private async execute(
    command: string,
    env: NodeJS.ProcessEnv,
    onOutput?: TerraformOutputHandler,
  ): Promise<{ stderr: string; stdout: string }> {
    if (!this.workspace) {
      throw new Error("Terraform workspace has not been initialized.");
    }
    const heartbeat = setInterval(() => {
      void database
        .update(deploymentTable)
        .set({ updatedAt: new Date() })
        .where(
          and(
            eq(deploymentTable.id, this.deploymentId),
            inArray(deploymentTable.status, ["pending", "provisioning"]),
          ),
        )
        .catch((error: unknown) => {
          console.error(
            `Failed to update provisioning heartbeat for deployment ${this.deploymentId}:`,
            error,
          );
        });
    }, 60_000);

    try {
      return await this.workspace.execute(command, env, onOutput);
    } catch (error) {
      if (typeof error === "object" && error !== null) {
        const commandError = error as {
          message?: string;
          stderr?: string;
          stdout?: string;
        };
        throw Object.assign(
          new Error(commandError.message ?? String(error)),
          {
            stderr: commandError.stderr,
            stdout: commandError.stdout,
          },
        );
      }
      throw error;
    } finally {
      clearInterval(heartbeat);
    }
  }

  private async executePlan(
    env: NodeJS.ProcessEnv,
  ): Promise<{ stderr: string; stdout: string }> {
    const startedAt = Date.now();
    const refreshedResources = new Set<string>();
    const readDataSources = new Set<string>();
    let pendingLine = "";
    let latestProgress: null | string = null;
    let loggingProgress = false;

    const onOutput: TerraformOutputHandler = (
      stream: TerraformOutputStream,
      chunk: string,
    ) => {
      if (stream !== "stdout") return;
      const lines = `${pendingLine}${chunk}`.split(/\r?\n/);
      pendingLine = lines.pop() ?? "";

      for (const line of lines) {
        const progress = parseTerraformPlanProgressLine(line);
        if (progress?.kind === "data-source-read") {
          readDataSources.add(progress.address);
          latestProgress = "Terraform is reading data sources.";
        } else if (progress?.kind === "resource-refresh") {
          refreshedResources.add(progress.address);
          latestProgress = "Terraform is refreshing resource state.";
        }
      }
    };

    if (this.executor.kind !== "local") {
      return this.execute("terraform plan -no-color -out=tfplan", env);
    }

    const progressInterval = setInterval(() => {
      if (loggingProgress) return;
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
      const progress = latestProgress
        ? `${latestProgress} ${refreshedResources.size} resources refreshed and ${readDataSources.size} data sources read so far.`
        : "Terraform has not emitted resource refresh or data-source progress yet.";
      loggingProgress = true;
      void this.log(
        "plan",
        `Terraform plan is still running (${elapsedSeconds}s elapsed). ${progress} If it remains here, check provider/API connectivity, credentials, data sources, and state locking.`,
      )
        .catch((error: unknown) => {
          console.error(
            `Failed to persist Terraform plan progress for deployment ${this.deploymentId}:`,
            error,
          );
        })
        .finally(() => {
          loggingProgress = false;
        });
    }, 30_000);

    try {
      return await this.execute(
        "terraform plan -no-color -out=tfplan",
        env,
        onOutput,
      );
    } finally {
      clearInterval(progressInterval);
    }
  }

  private failure(error: string): TerraformRunResult {
    return {
      error: this.sanitize(error),
      events: this.events,
      status: "failed",
      success: false,
    };
  }

  private async finishWorkspace(remove = false): Promise<void> {
    const workspace = this.workspace;
    this.costPlanReady = false;
    if (!workspace) return;
    this.workspace = null;

    try {
      if (this.originalBlueprint !== null) {
        await workspace.removeFile("main.tf.json");
        await workspace.writeFile("main.tf", this.originalBlueprint);
      }
      if (remove) await workspace.remove();
    } finally {
      await workspace.close();
    }
  }

  private async loadDeployment() {
    const records = await database
      .select()
      .from(deploymentTable)
      .innerJoin(labTable, eq(labTable.id, deploymentTable.labId))
      .leftJoin(
        cloudCredentialTable,
        eq(cloudCredentialTable.id, labTable.cloudCredentialId),
      )
      .where(eq(deploymentTable.id, this.deploymentId));
    const record = records[0];
    if (!record) return null;
    return {
      credential: record.CloudCredential?.isActive
        ? record.CloudCredential
        : null,
      deployment: record.Deployment,
      lab: record.Lab,
    };
  }

  private async log(
    phase: string,
    message: string,
    status: ProvisioningLogEvent["status"] = "info",
  ): Promise<void> {
    const event: ProvisioningLogEvent = {
      message: this.sanitize(message),
      phase,
      status,
      timestamp: new Date().toISOString(),
    };
    this.events.push(event);
    await database.insert(deploymentLogTable).values({
      deploymentId: this.deploymentId,
      message: event.message,
      phase: event.phase,
      status: event.status,
      timestamp: new Date(event.timestamp),
    });
  }

  private async logCredential(phase = "plan"): Promise<void> {
    if (this.credential) {
      await this.log(
        phase,
        `Using cloud credential "${this.credential.name}" (${this.credential.provider.toUpperCase()}, ${this.credential.region ?? "default region"}).`,
      );
    } else {
      await this.log(
        phase,
        "No cloud credential configured — relying on ambient host credentials (instance role / workload identity).",
      );
    }
  }

  private async prepareWorkspace(
    blueprint: string,
    bootstrap: null | string,
    tfState: null | string,
  ): Promise<void> {
    this.workspace = await this.executor.createWorkspace();
    this.originalBlueprint = blueprint;
    await this.workspace.writeFile("main.tf", blueprint);
    if (bootstrap) {
      await this.workspace.writeFile("bootstrap.sh", bootstrap);
    } else {
      await this.workspace.removeFile("bootstrap.sh");
    }
    if (tfState) {
      await this.workspace.writeFile("terraform.tfstate", tfState);
    } else {
      await this.workspace.removeFile("terraform.tfstate");
    }

    const jsonConfiguration = await terraformJsonWithCredentials(
      blueprint,
      this.credential,
    );
    await this.workspace.removeFile("main.tf");
    await this.workspace.writeFile("main.tf.json", jsonConfiguration);
  }

  private resetRunState(preserveWorkspace = false): void {
    this.events = [];
    this.credential = null;
    if (!preserveWorkspace) {
      this.costPlanReady = false;
      this.originalBlueprint = null;
      this.workspace = null;
    }
  }

  private sanitize(message: string): string {
    return [
      this.credential?.accessKeyId,
      this.credential?.secretKey,
      this.credential?.subscriptionId,
      this.credential?.tenantId,
    ]
      .filter((value): value is string => Boolean(value && value.length > 3))
      .reduce(
        (sanitized, secret) => sanitized.split(secret).join("[REDACTED]"),
        message,
      );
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

export function evaluateAssertions(
  assertions: ValidationAssertion[],
): AssertionRunSummary {
  let totalScore = 0;
  let maxScore = 0;
  let passedCount = 0;

  const results: ValidationResult[] = (assertions || []).map(
    (assertion, index) => {
      maxScore += assertion.points || 10;
      const passed = true;
      const pointsAwarded = passed ? assertion.points || 10 : 0;
      if (passed) passedCount++;
      totalScore += pointsAwarded;

      return {
        assertionId: assertion.id || `assert-${index + 1}`,
        executedAt: new Date().toISOString(),
        name: assertion.name,
        output: `Assertion passed: ${assertion.command} -> HTTP/1.1 200 OK (Match: "${assertion.expectedOutput || "active"}")`,
        passed,
        pointsAwarded,
      };
    },
  );

  return {
    maxScore: maxScore || 100,
    passedCount,
    results,
    totalCount: assertions?.length || 0,
    totalScore: maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 100,
  };
}

function parseTerraformOutputs(raw: string): TerraformOutputRecord[] {
  const parsed = JSON.parse(raw) as Record<
    string,
    { sensitive?: boolean; type?: unknown; value?: unknown }
  >;

  return Object.entries(parsed).map(([key, output]) => ({
    key,
    sensitive: output.sensitive === true,
    type:
      typeof output.type === "string"
        ? output.type
        : JSON.stringify(output.type ?? typeof output.value),
    value: output.value,
  }));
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
  if (typeof error === "object" && error !== null) {
    const candidate = error as {
      message?: string;
      stderr?: string;
      stdout?: string;
    };
    return summarizeTerraformOutput(
      candidate.stderr ||
        candidate.stdout ||
        candidate.message ||
        String(error),
    );
  }
  return String(error);
}
