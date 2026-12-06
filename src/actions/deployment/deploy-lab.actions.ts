"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { unauthorized } from "next/navigation";
import * as z from "zod";

import { auth, database } from "@/lib";
import {
  releaseDeploymentBudget,
  reserveDeploymentBudget,
} from "@/lib/deployment-cost";
import { TerraformRunner } from "@/lib/terraform/runner";
import {
  course as courseTable,
  deployment as deploymentTable,
  enrollment as enrollmentTable,
  lab as labTable,
  lesson as lessonTable,
} from "@/schema";

const deployLabValidation = z.object({
  courseId: z.uuid(),
  labId: z.coerce.number(),
});

export type DeployLabState = {
  deploymentId?: number;
  error?: string;
  message?: string;
  status?: string;
  success?: boolean;
};

export async function deployLabAction(
  _prevState: DeployLabState,
  formData: FormData,
): Promise<DeployLabState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const parsed = deployLabValidation.safeParse({
    courseId: formData.get("courseId"),
    labId: formData.get("labId"),
  });
  if (!parsed.success) {
    return { error: "Parâmetros do laboratório inválidos.", success: false };
  }

  const member = await auth.api.getActiveMember({ headers });
  const organization = await auth.api.getOrganization({ headers });

  if (!organization || !member) {
    return { error: "Nenhuma organização ativa.", success: false };
  }

  const isStaff =
    member.role === "owner" ||
    member.role === "admin" ||
    session.user.role === "admin";

  const { courseId, labId } = parsed.data;

  const enrollment = await database
    .select()
    .from(enrollmentTable)
    .where(
      and(
        eq(enrollmentTable.memberId, member.id),
        eq(enrollmentTable.courseId, courseId),
      ),
    );

  if (enrollment.length === 0 && !isStaff) {
    return { error: "Você não é membro desta instituição.", success: false };
  }

  const labRecords = await database
    .select()
    .from(labTable)
    .where(eq(labTable.id, labId));

  if (labRecords.length === 0) {
    return { error: "Laboratório não encontrado.", success: false };
  }

  const [lab] = labRecords;
  const [labCourse] = await database
    .select({
      courseId: courseTable.id,
      organizationId: courseTable.organizationId,
    })
    .from(lessonTable)
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(and(eq(lessonTable.id, lab.lessonId), eq(courseTable.id, courseId)));
  if (!labCourse || labCourse.organizationId !== organization.id) {
    return {
      error: "Laboratório não pertence ao curso ativo.",
      success: false,
    };
  }

  // Controle de idempotência: verificar se já está ativo para a turma ou aluno
  if (lab.isShared) {
    const deploymentRecords = await database
      .select()
      .from(deploymentTable)
      .where(
        and(
          eq(deploymentTable.labId, labId),
          eq(deploymentTable.organizationId, organization.id),
          inArray(deploymentTable.status, [
            "pending",
            "running",
            "provisioning",
          ]),
        ),
      );

    if (deploymentRecords.length > 0) {
      const [{ id, status }] = deploymentRecords;
      return {
        deploymentId: id,
        message: "O laboratório compartilhado já está em execução.",
        status,
        success: true,
      };
    }
  } else {
    const deploymentRecords = await database
      .select()
      .from(deploymentTable)
      .where(
        and(
          eq(deploymentTable.labId, labId),
          eq(deploymentTable.memberId, member.id),
          inArray(deploymentTable.status, [
            "pending",
            "running",
            "provisioning",
          ]),
        ),
      );

    if (deploymentRecords.length > 0) {
      return {
        deploymentId: deploymentRecords[0].id,
        message: "Você já possui um ambiente ativo para este laboratório.",
        status: deploymentRecords[0].status,
        success: true,
      };
    }
  }

  // Verificação de limites de simultaneidade e orçamento
  const activeCount = await database
    .select({ count: sql<number>`count(*)` })
    .from(deploymentTable)
    .where(
      and(
        eq(deploymentTable.organizationId, organization.id),
        inArray(deploymentTable.status, ["pending", "running", "provisioning"]),
      ),
    );

  if (
    organization.maxConcurrentLabs &&
    Number(activeCount[0]?.count || 0) >= organization.maxConcurrentLabs
  ) {
    return {
      error: `Limite de concorrência da instituição atingido (${organization.maxConcurrentLabs} laboratórios ativos). Aguarde a conclusão de outro laboratório ou contate o administrador.`,
      success: false,
    };
  }

  const expiresAt = new Date(Date.now() + (lab.ttlMinutes || 120) * 60 * 1000);
  const hourlyCost = lab.estimatedHourlyCost || 25;
  const fallbackEstimatedCost =
    hourlyCost * Math.max(1, Math.ceil((lab.ttlMinutes || 120) / 60));

  const [newDeployment] = await database
    .insert(deploymentTable)
    .values({
      costAccumulated: 0,
      estimatedCost: fallbackEstimatedCost,
      expiresAt,
      labId,
      memberId: lab.isShared ? null : member.id,
      organizationId: organization.id,
      startedAt: new Date(),
      status: "pending",
    })
    .returning();

  let estimatedCost = fallbackEstimatedCost;
  let estimateMetadata: Record<string, unknown> | undefined;
  const terraformRunner = new TerraformRunner(newDeployment.id);
  const discardCostEstimate = async () => {
    try {
      await terraformRunner.discardCostEstimate();
    } catch (error) {
      console.error(
        `Failed to clean up Terraform cost-estimation workspace for deployment ${newDeployment.id}:`,
        error,
      );
    }
  };
  try {
    const cloudEstimate = await terraformRunner.estimateCost(
      lab.ttlMinutes || 120,
    );
    if (cloudEstimate) {
      estimatedCost = cloudEstimate.plannedCents;
      estimateMetadata = {
        confidence: cloudEstimate.confidence,
        hourlyCents: cloudEstimate.hourlyCents,
        source: cloudEstimate.source,
        warnings: cloudEstimate.warnings,
      };
      await database
        .update(deploymentTable)
        .set({ estimatedCost })
        .where(eq(deploymentTable.id, newDeployment.id));
    }
  } catch (error) {
    console.warn("AWS cost estimation unavailable; using lab fallback:", error);
    await discardCostEstimate();
  }

  let reserved: boolean;
  try {
    reserved = await reserveDeploymentBudget({
      deploymentId: newDeployment.id,
      estimatedCost,
      labId,
      metadata: estimateMetadata,
      organizationId: organization.id,
    });
  } catch (error) {
    await discardCostEstimate();
    throw error;
  }
  if (!reserved) {
    await discardCostEstimate();
    await database
      .delete(deploymentTable)
      .where(eq(deploymentTable.id, newDeployment.id));
    return {
      error:
        "O orçamento mensal disponível não comporta o custo previsto deste laboratório.",
      success: false,
    };
  }

  await database
    .update(deploymentTable)
    .set({ status: "provisioning" })
    .where(eq(deploymentTable.id, newDeployment.id));

  // Executar Terraform runner
  try {
    const runResult = await terraformRunner.apply();

    if (!runResult.success) {
      await releaseDeploymentBudget(newDeployment.id, "terraform_apply_failed");
      return {
        deploymentId: newDeployment.id,
        error:
          runResult.error || "Falha ao provisionar recursos com Terraform.",
        status: "failed",
        success: false,
      };
    }

    revalidatePath(
      `/organizations/${organization.id}/courses/${courseId}/lessons/${lab.lessonId}/labs/${labId}`,
    );

    return {
      deploymentId: newDeployment.id,
      status: runResult.status,
      success: true,
    };
  } catch (err: unknown) {
    await releaseDeploymentBudget(
      newDeployment.id,
      "terraform_apply_exception",
    );

    await database
      .update(deploymentTable)
      .set({ status: "failed" })
      .where(eq(deploymentTable.id, newDeployment.id));

    return {
      deploymentId: newDeployment.id,
      error:
        err instanceof Error
          ? err.message
          : "Exceção inesperada durante o deploy do Terraform.",
      status: "failed",
      success: false,
    };
  }
}
