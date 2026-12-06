export type TerraformPlanProgress = {
  address: string;
  kind: "data-source-read" | "resource-refresh";
};

export function parseTerraformPlanProgressLine(
  line: string,
): null | TerraformPlanProgress {
  const separator = line.indexOf(": ");
  if (separator < 0) return null;

  const address = line.slice(0, separator).trim();
  const status = line.slice(separator + 2).trim();
  if (/^(Reading|Still reading|Read complete|Read failed)\b/.test(status)) {
    return { address, kind: "data-source-read" };
  }
  if (/^(Refreshing state|Still refreshing|Refresh complete)\b/.test(status)) {
    return { address, kind: "resource-refresh" };
  }
  return null;
}
