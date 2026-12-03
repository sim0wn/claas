"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth, database } from "@/lib";
import {
  finalizeDeploymentCost,
  releaseDeploymentBudget,
  reserveDeploymentBudget,
} from "@/lib/deployment-cost";
import { TerraformRunner } from "@/lib/terraform/runner";
import {
  deploymentLog as deploymentLogTable,
  deployment as deploymentTable,
  lab as labTable,
} from "@/schema";

export type RestartDeploymentState = {
  deploymentId?: number;
  error?: string;
  status?: string;
  success?: boolean;
};

const restartDeploymentValidation = z.object({
  courseId: z.string().min(1),
  deploymentId: z.coerce.number(),
  labId: z.coerce.number(),
  lessonId: z.coerce.number(),
  organizationId: z.string().min(1),
});

export async function restartDeploymentAction(
  _prevState: unknown,
  formData: FormData,
): Promise<RestartDeploymentState> {
  const parsed = restartDeploymentValidation.safeParse({
    courseId: formData.get("courseId"),
    deploymentId: formData.get("deploymentId"),
    labId: formData.get("labId"),
    lessonId: formData.get("lessonId"),
    organizationId: formData.get("organizationId"),
  });

  if (!parsed.success) {
    return {
      error: "Parâmetros do deployment inválidos.",
      success: false,
    };
  }

  const { courseId, deploymentId, labId, lessonId, organizationId } =
    parsed.data;
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const depRecords = await database
    .select()
    .from(deploymentTable)
    .where(eq(deploymentTable.id, deploymentId));

  if (depRecords.length === 0) {
    return { error: "Deployment não encontrado.", success: false };
  }

  const dep = depRecords[0];

  const organization = await auth.api.getOrganization({ headers });
  const currentMember = await auth.api.getActiveMember({ headers });
  if (!organization || organization.id !== organizationId || !currentMember) {
    forbidden();
  }
  const isStaff =
    currentMember?.role === "owner" ||
    currentMember?.role === "admin" ||
    session.user.role === "admin";

  const isOwner =
    dep.memberId && currentMember && dep.memberId === currentMember.id;

  if (dep.organizationId !== organization.id || (!isStaff && !isOwner)) {
    forbidden();
  }

  const labRecords = await database
    .select()
    .from(labTable)
    .where(eq(labTable.id, labId));

  if (labRecords.length === 0) {
    return { error: "Laboratório não encontrado.", success: false };
  }

  const terraformRunner = new TerraformRunner(deploymentId);
  const destroyResult = await terraformRunner.destroy();
  if (!destroyResult.success) {
    return {
      deploymentId,
      error: destroyResult.error || "Falha ao destruir o ambiente anterior.",
      status: destroyResult.status,
      success: false,
    };
  }
  await finalizeDeploymentCost(deploymentId, "deployment_restarted");

  await database
    .delete(deploymentLogTable)
    .where(eq(deploymentLogTable.deploymentId, deploymentId));

  // Reciclar o deployment existente
  await database
    .update(deploymentTable)
    .set({
      actualCost: 0,
      costAccumulated: 0,
      destroyedAt: null,
      reservedCost: 0,
      startedAt: new Date(),
      status: "pending",
      stoppedAt: null,
    })
    .where(eq(deploymentTable.id, deploymentId));

  const reserved = await reserveDeploymentBudget({
    deploymentId,
    estimatedCost: dep.estimatedCost,
    labId: dep.labId,
    organizationId: dep.organizationId,
  });
  if (!reserved) {
    await database
      .update(deploymentTable)
      .set({ status: "failed" })
      .where(eq(deploymentTable.id, deploymentId));
    return {
      deploymentId,
      error: "O orçamento disponível não comporta o reinício do deployment.",
      status: "failed",
      success: false,
    };
  }

  await database
    .update(deploymentTable)
    .set({ status: "provisioning" })
    .where(eq(deploymentTable.id, deploymentId));

  const runResult = await terraformRunner.apply();
  if (!runResult.success) {
    await releaseDeploymentBudget(deploymentId, "terraform_restart_failed");
  }

  revalidatePath(
    `/organizations/${organizationId}/courses/${courseId}/lessons/${lessonId}/labs/${labId}`,
  );

  return {
    deploymentId,
    error: runResult.error,
    status: runResult.status,
    success: runResult.success,
  };
}
