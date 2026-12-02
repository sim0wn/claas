"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth, database } from "@/lib";
import { finalizeDeploymentCost } from "@/lib/deployment-cost";
import { TerraformRunner } from "@/lib/terraform/runner";
import { deployment as deploymentTable } from "@/schema";

export type TerminateDeploymentState = {
  error?: string;
  status?: string;
  success?: boolean;
};

const terminateDeploymentValidation = z.object({
  courseId: z.string().min(1),
  deploymentId: z.coerce.number(),
  labId: z.coerce.number(),
  lessonId: z.coerce.number(),
  organizationId: z.string().min(1),
});

export async function terminateDeploymentAction(
  _previousState: TerminateDeploymentState,
  formData: FormData,
): Promise<TerminateDeploymentState> {
  const parsed = terminateDeploymentValidation.safeParse({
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
    currentMember.role === "owner" ||
    currentMember.role === "admin" ||
    session.user.role === "admin";

  const isOwner = dep.memberId === currentMember.id;

  if (dep.organizationId !== organization.id || (!isStaff && !isOwner)) {
    forbidden();
  }

  const destroyResult = await new TerraformRunner(deploymentId).destroy();
  if (destroyResult.success) {
    await finalizeDeploymentCost(deploymentId, "deployment_terminated");
  }

  revalidatePath(
    `/organizations/${organizationId}/courses/${courseId}/lessons/${lessonId}/labs/${labId}`,
  );

  return {
    error: destroyResult.error,
    status: destroyResult.status,
    success: destroyResult.success,
  };
}
