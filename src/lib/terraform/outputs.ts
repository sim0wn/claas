import type { TerraformOutputRecord } from "./types";

export function parseTerraformOutputs(
  raw: string,
  sessionToken?: null | string,
): TerraformOutputRecord[] {
  const parsed = JSON.parse(raw) as Record<
    string,
    { sensitive?: boolean; type?: unknown; value?: unknown }
  >;

  return Object.entries(parsed).map(([key, output]) => ({
    key: redactSecretText(key, sessionToken),
    sensitive: output.sensitive === true,
    type:
      typeof output.type === "string"
        ? output.type
        : JSON.stringify(output.type ?? typeof output.value),
    value: redactSecret(output.value, sessionToken),
  }));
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
