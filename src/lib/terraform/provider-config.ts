import { parse } from "@cdktf/hcl2json";

import type { CloudCredentialRecord } from "./types";

type TerraformJson = Record<string, unknown>;

const providerName: Record<string, string | undefined> = {
  aws: "aws",
  azure: "azurerm",
  gcp: "google",
};

export async function terraformJsonWithCredentials(
  blueprint: string,
  credential: CloudCredentialRecord | null,
): Promise<string> {
  const isJsonBlueprint = blueprint.trimStart().startsWith("{");
  const parsed = isJsonBlueprint
    ? JSON.parse(blueprint)
    : await parse("main.tf", blueprint);
  if (!isTerraformJson(parsed)) {
    throw new Error("O blueprint Terraform não produziu uma configuração JSON válida.");
  }
  if (!isJsonBlueprint) normalizeVariableTypes(parsed);

  if (!credential) return JSON.stringify(parsed, null, 2);

  const provider = providerName[credential.provider];
  if (!provider) return JSON.stringify(parsed, null, 2);

  const attributes = providerAttributes(credential);
  if ("provider" in parsed && !isTerraformJson(parsed.provider)) {
    throw new Error("A configuração do provider Terraform está malformada.");
  }
  const providerConfig = isTerraformJson(parsed.provider)
    ? parsed.provider
    : {};
  const blocks = providerConfig[provider];
  if (blocks !== undefined && !Array.isArray(blocks)) {
    throw new Error(`O provider Terraform "${provider}" está malformado.`);
  }
  const configurations = Array.isArray(blocks) ? blocks : [];
  const defaultIndex = configurations.findIndex(
    (configuration) =>
      isTerraformJson(configuration) && !("alias" in configuration),
  );

  if (defaultIndex === -1) {
    configurations.push({
      ...(provider === "azurerm" ? { features: [{}] } : {}),
      ...attributes,
    });
  } else {
    const existing = configurations[defaultIndex];
    if (!isTerraformJson(existing)) {
      throw new Error(`O provider Terraform "${provider}" está malformado.`);
    }
    configurations[defaultIndex] = {
      ...existing,
      ...(provider === "azurerm" && !("features" in existing)
        ? { features: [{}] }
        : {}),
      ...attributes,
    };
  }

  parsed.provider = { ...providerConfig, [provider]: configurations };
  return JSON.stringify(parsed, null, 2);
}

function isTerraformJson(value: unknown): value is TerraformJson {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeVariableTypes(configuration: TerraformJson): void {
  const variables = configuration.variable;
  if (!isTerraformJson(variables)) return;

  for (const variableBlocks of Object.values(variables)) {
    if (!Array.isArray(variableBlocks)) {
      throw new Error("A definição de variáveis Terraform está malformada.");
    }
    for (const block of variableBlocks) {
      if (!isTerraformJson(block) || typeof block.type !== "string") continue;
      const wrappedType = /^\$\{([\s\S]+)\}$/.exec(block.type);
      if (wrappedType) block.type = wrappedType[1];
    }
  }
}

function providerAttributes(
  credential: CloudCredentialRecord,
): Record<string, string> {
  switch (credential.provider) {
    case "aws":
      return {
        ...(credential.accessKeyId
          ? { access_key: credential.accessKeyId }
          : {}),
        ...(credential.secretKey ? { secret_key: credential.secretKey } : {}),
        ...(credential.sessionToken ? { token: credential.sessionToken } : {}),
        ...(credential.region ? { region: credential.region } : {}),
      };
    case "azure":
      return {
        ...(credential.accessKeyId
          ? { client_id: credential.accessKeyId }
          : {}),
        ...(credential.secretKey
          ? { client_secret: credential.secretKey }
          : {}),
        ...(credential.subscriptionId
          ? { subscription_id: credential.subscriptionId }
          : {}),
        ...(credential.tenantId ? { tenant_id: credential.tenantId } : {}),
      };
    case "gcp":
      return {
        ...(credential.region ? { region: credential.region } : {}),
        ...(credential.secretKey
          ? { credentials: credential.secretKey }
          : {}),
      };
    default:
      return {};
  }
}
