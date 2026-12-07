import * as z from "zod";

import { isMissingAwsSessionToken } from "@/lib/cloud-credential-validation";

import { optionalText, organizationIdField } from "./common";

const credentialFields = {
  accessKeyId: optionalText,
  name: z.string().trim().min(2, "Informe um nome para a credencial."),
  provider: z.enum(["aws", "gcp", "azure", "local"]),
  region: z.string().trim().min(1, "Informe a região."),
  secretKey: optionalText,
  sessionToken: optionalText,
  subscriptionId: optionalText,
  tenantId: optionalText,
};

export const createCloudCredentialValidation = z
  .object({ ...credentialFields, organizationId: organizationIdField })
  .superRefine((credential, context) => {
    if (credential.provider === "azure") {
      if (!credential.tenantId) {
        context.addIssue({
          code: "custom",
          message: "Informe o tenant ID do Azure.",
          path: ["tenantId"],
        });
      }
      if (!credential.subscriptionId) {
        context.addIssue({
          code: "custom",
          message: "Informe o subscription ID do Azure.",
          path: ["subscriptionId"],
        });
      }
    }
    if (
      credential.provider === "aws" &&
      isMissingAwsSessionToken(credential.accessKeyId, credential.sessionToken)
    ) {
      context.addIssue({
        code: "custom",
        message: "Informe o AWS session token para credenciais temporárias.",
        path: ["sessionToken"],
      });
    }
  });

/** Na edição, campos em branco preservam o valor armazenado. */
export const updateCloudCredentialValidation = z.object({
  ...credentialFields,
  cloudCredentialId: z.uuid("Credencial inválida."),
});

export const cloudCredentialIdValidation = z.object({
  cloudCredentialId: z.uuid("Credencial inválida."),
});

export const toggleCloudCredentialValidation =
  cloudCredentialIdValidation.extend({
    isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
  });
