import { database } from "@/lib/database";
import { recoverStaleDeploymentQuery } from "@/lib/deployment-sql";

const STALE_DEPLOYMENT_AGE_MS = 15 * 60 * 1000;

export async function recoverStaleDeployment(deploymentId: number) {
  const updatedBefore = new Date(Date.now() - STALE_DEPLOYMENT_AGE_MS);

  const recovered = await database.execute<{ id: number }>(
    recoverStaleDeploymentQuery(deploymentId, updatedBefore),
    "objects",
  );

  return recovered.length > 0;
}
