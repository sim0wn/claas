import type { TerraformExecutor } from "./types";

import { LocalTerraformExecutor } from "./local";
import { VercelTerraformExecutor } from "./vercel";

export * from "./types";

export function getTerraformExecutor(deploymentId: number): TerraformExecutor {
  return process.env.VERCEL === "1"
    ? new VercelTerraformExecutor(deploymentId)
    : new LocalTerraformExecutor(deploymentId);
}
