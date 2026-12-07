/** Sem dependências de servidor: pode ser importado por componentes cliente. */
const IN_PROGRESS_STATUSES = new Set(["destroying", "pending", "provisioning"]);

export function isDeploymentInProgress(status: string): boolean {
  return IN_PROGRESS_STATUSES.has(status);
}
