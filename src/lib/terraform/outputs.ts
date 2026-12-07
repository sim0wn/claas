import type { TerraformOutputRecord } from "./types";

type ParseOptions = {
  /** Descrições declaradas no blueprint (`terraform output -json` não as inclui). */
  descriptions?: Record<string, string>;
  sessionToken?: null | string;
};

type RawOutput = { sensitive?: boolean; type?: unknown; value?: unknown };

/**
 * Lê as descrições dos blocos `output` da configuração JSON gerada a partir
 * do blueprint (formato HCL→JSON: `output.<nome>[0].description`).
 */
export function extractOutputDescriptions(
  configuration: unknown,
): Record<string, string> {
  if (!isRecord(configuration) || !isRecord(configuration.output)) return {};

  const descriptions: Record<string, string> = {};
  for (const [name, definition] of Object.entries(configuration.output)) {
    const block = Array.isArray(definition) ? definition[0] : definition;
    if (isRecord(block) && typeof block.description === "string") {
      const description = block.description.trim();
      if (description) descriptions[name] = description;
    }
  }
  return descriptions;
}

export function parseTerraformOutputs(
  raw: string,
  { descriptions = {}, sessionToken }: ParseOptions = {},
): TerraformOutputRecord[] {
  const parsed = JSON.parse(raw) as Record<string, RawOutput>;

  return Object.entries(parsed).map(([key, output]) => {
    const description = descriptions[key];
    return {
      key: redactSecretText(key, sessionToken),
      sensitive: output.sensitive === true,
      type:
        typeof output.type === "string"
          ? output.type
          : JSON.stringify(output.type ?? typeof output.value),
      value: redactSecret(output.value, sessionToken),
      ...(description && {
        description: redactSecretText(description, sessionToken),
      }),
    };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function redactSecret(value: unknown, secret?: null | string): unknown {
  if (!secret) return value;
  if (typeof value === "string") {
    return redactSecretText(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecret(item, secret));
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key.split(secret).join("[REDACTED]"),
        redactSecret(item, secret),
      ]),
    );
  }
  return value;
}

function redactSecretText(value: string, secret?: null | string): string {
  return secret ? value.split(secret).join("[REDACTED]") : value;
}
