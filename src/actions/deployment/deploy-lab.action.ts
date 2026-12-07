"use server";

import { and, count, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { fail, ok } from "@/lib/action-result";
import { requireLabParticipation } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { reserveDeploymentBudget } from "@/lib/deployment-cost";
import { applyDeployment } from "@/lib/deployment-tasks";
import { createLogger } from "@/lib/logger";
import { labPath } from "@/lib/paths";
import { TerraformRunner } from "@/lib/terraform/runner";
import {
  deployment as deploymentTable,
  lab as labTable,
  organization as organizationTable,
} from "@/schema";
import { deployLabValidation } from "@/validations";

const log = createLogger("deploy-lab");
const ACTIVE_STATUSES = ["pending", "running", "provisioning"];

export const deployLabAction = defineAction(
  "deployLab",
  deployLabValidation,
  async ({ labId }) => {
    const scope = await requireLabParticipation(labId);
    if (!scope.member)
      return fail("Apenas membros da instituição podem iniciar laboratórios.");
    const { member, organizationId } = scope;

    const [[lab], [organization]] = await Promise.all([
      database.select().from(labTable).where(eq(labTable.id, labId)),
      database
        .select({ maxConcurrentLabs: organizationTable.maxConcurrentLabs })
        .from(organizationTable)
        .where(eq(organizationTable.id, organizationId)),
    ]);

    // Idempotência: laboratório compartilhado vale para a turma, individual para o aluno.
    const [existing] = await database
      .select({ id: deploymentTable.id, status: deploymentTable.status })
      .from(deploymentTable)
      .where(
        and(
          eq(deploymentTable.labId, labId),
          inArray(deploymentTable.status, ACTIVE_STATUSES),
          lab.isShared
            ? eq(deploymentTable.organizationId, organizationId)
            : eq(deploymentTable.memberId, member.id),
        ),
      );
    if (existing) {
      return ok({
        deploymentId: existing.id,
        message: lab.isShared
          ? "O laboratório compartilhado já está em execução."
          : "Você já possui um ambiente ativo para este laboratório.",
        status: existing.status,
      });
    }

    const [{ active }] = await database
      .select({ active: count() })
      .from(deploymentTable)
      .where(
        and(
          eq(deploymentTable.organizationId, organizationId),
          inArray(deploymentTable.status, ACTIVE_STATUSES),
        ),
      );
    if (
      organization.maxConcurrentLabs &&
      active >= organization.maxConcurrentLabs
    ) {
      return fail(
        `Limite de concorrência da instituição atingido (${organization.maxConcurrentLabs} laboratórios ativos). Aguarde a conclusão de outro laboratório ou contate o administrador.`,
      );
    }

    const ttlMinutes = lab.ttlMinutes || 120;
    const fallbackEstimatedCost =
      (lab.estimatedHourlyCost || 25) * Math.max(1, Math.ceil(ttlMinutes / 60));
    const [created] = await database
      .insert(deploymentTable)
      .values({
        costAccumulated: 0,
        estimatedCost: fallbackEstimatedCost,
        expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
        labId,
        memberId: lab.isShared ? null : member.id,
        organizationId,
        startedAt: new Date(),
        status: "pending",
      })
      .returning();

    const runner = new TerraformRunner(created.id);
    const discard = () =>
      runner.discardCostEstimate().catch((error: unknown) => {
        log.error(
          { deploymentId: created.id, err: error },
          "failed to clean up cost-estimation workspace",
        );
      });

    let estimatedCost = fallbackEstimatedCost;
    let estimateMetadata: Record<string, unknown> | undefined;
    try {
      const estimate = await runner.estimateCost(ttlMinutes);
      if (estimate) {
        estimatedCost = estimate.plannedCents;
        estimateMetadata = {
          confidence: estimate.confidence,
          hourlyCents: estimate.hourlyCents,
          source: estimate.source,
          warnings: estimate.warnings,
        };
        await database
          .update(deploymentTable)
          .set({ estimatedCost })
          .where(eq(deploymentTable.id, created.id));
      }
    } catch (error) {
      log.warn(
        { deploymentId: created.id, err: error },
        "cost estimation unavailable; using lab fallback",
      );
      await discard();
    }

    let reserved: boolean;
    try {
      reserved = await reserveDeploymentBudget({
        deploymentId: created.id,
        estimatedCost,
        labId,
        metadata: estimateMetadata,
        organizationId,
      });
    } catch (error) {
      await discard();
      throw error;
    }
    if (!reserved) {
      await discard();
      await database
        .delete(deploymentTable)
        .where(eq(deploymentTable.id, created.id));
      return fail(
        "O orçamento mensal disponível não comporta o custo previsto deste laboratório.",
      );
    }

    await database
      .update(deploymentTable)
      .set({ status: "provisioning" })
      .where(eq(deploymentTable.id, created.id));

    // O Terraform pode levar minutos: roda após a resposta e o cliente acompanha pelo stream.
    after(() => applyDeployment(runner, created.id, "terraform_apply_failed"));

    revalidatePath(labPath(scope), "layout");
    return ok({
      deploymentId: created.id,
      message: "Provisionamento iniciado.",
      status: "provisioning",
    });
  },
);
