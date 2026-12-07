"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { ok } from "@/lib/action-result";
import { requireDeploymentAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { markDestroying, restartDeployment } from "@/lib/deployment-tasks";
import { labPath } from "@/lib/paths";
import { TerraformRunner } from "@/lib/terraform/runner";
import { deployment, deploymentLog } from "@/schema";
import { manageDeploymentValidation } from "@/validations";

export const restartDeploymentAction = defineAction(
  "restartDeployment",
  manageDeploymentValidation,
  async ({ deploymentId }) => {
    const scope = await requireDeploymentAccess(deploymentId, { manage: true });
    const [record] = await database
      .select()
      .from(deployment)
      .where(eq(deployment.id, deploymentId));

    await markDestroying(deploymentId);

    after(async () => {
      const runner = new TerraformRunner(deploymentId);
      // Os logs anteriores são descartados assim que o ambiente antigo é destruído.
      await restartDeployment(runner, record, async () => {
        await database
          .delete(deploymentLog)
          .where(eq(deploymentLog.deploymentId, deploymentId));
      });
    });

    revalidatePath(labPath(scope), "layout");
    return ok({ deploymentId, message: "Reinício iniciado." });
  },
);
