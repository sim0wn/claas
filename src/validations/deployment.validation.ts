import * as z from "zod";

import { positiveInt } from "./common";

export const deployLabValidation = z.object({
  labId: positiveInt("Laboratório inválido."),
});

export const manageDeploymentValidation = z.object({
  deploymentId: positiveInt("Implantação inválida."),
});
