"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { ok } from "@/lib/action-result";
import { requireDeploymentAccess } from "@/lib/authorization";
import { defineAction } from "@/lib/define-action";
import { destroyDeployment, markDestroying } from "@/lib/deployment-tasks";
import { labPath } from "@/lib/paths";
import { TerraformRunner } from "@/lib/terraform/runner";
import { manageDeploymentValidation } from "@/validations";

export const terminateDeploymentAction = defineAction(
  "terminateDeployment",
  manageDeploymentValidation,
  async ({ deploymentId }) => {
    const scope = await requireDeploymentAccess(deploymentId, { manage: true });

    await markDestroying(deploymentId);

    after(() =>
      destroyDeployment(
        new TerraformRunner(deploymentId),
        deploymentId,
        "deployment_terminated",
      ),
    );

    revalidatePath(labPath(scope), "layout");
    return ok({ deploymentId, message: "Encerramento iniciado." });
  },
);
