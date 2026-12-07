export type TerraformPlanProgress = {
  address: string;
  kind: "data-source-read" | "resource-refresh";
};

type PlanProgressReporter = (message: string) => Promise<void>;

/**
 * Acompanha a saída do `terraform plan` e reporta, a cada intervalo, um resumo
 * do progresso (útil porque o plan pode ficar minutos sem emitir logs).
 */
export function createPlanProgressTracker(
  report: PlanProgressReporter,
  intervalMs = 30_000,
) {
  const startedAt = Date.now();
  const refreshedResources = new Set<string>();
  const readDataSources = new Set<string>();
  let pendingLine = "";
  let latestProgress: null | string = null;
  let reporting = false;

  const interval = setInterval(() => {
    if (reporting) return;
    const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
    const progress = latestProgress
      ? `${latestProgress} ${refreshedResources.size} resources refreshed and ${readDataSources.size} data sources read so far.`
      : "Terraform has not emitted resource refresh or data-source progress yet.";
    reporting = true;
    void report(
      `Terraform plan is still running (${elapsedSeconds}s elapsed). ${progress} If it remains here, check provider/API connectivity, credentials, data sources, and state locking.`,
    )
      .catch(() => undefined)
      .finally(() => {
        reporting = false;
      });
  }, intervalMs);

  return {
    onOutput(stream: "stderr" | "stdout", chunk: string) {
      if (stream !== "stdout") return;
      const lines = `${pendingLine}${chunk}`.split(/\r?\n/);
      pendingLine = lines.pop() ?? "";
      for (const line of lines) {
        const progress = parseTerraformPlanProgressLine(line);
        if (progress?.kind === "data-source-read") {
          readDataSources.add(progress.address);
          latestProgress = "Terraform is reading data sources.";
        } else if (progress?.kind === "resource-refresh") {
          refreshedResources.add(progress.address);
          latestProgress = "Terraform is refreshing resource state.";
        }
      }
    },
    stop() {
      clearInterval(interval);
    },
  };
}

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
