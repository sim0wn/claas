"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type {
  DeploymentLogView,
  DeploymentOutputView,
  DeploymentSnapshot,
} from "@/lib/deployment";

export type DeploymentStreamState = {
  deployment: DeploymentView | null;
  logs: DeploymentLogView[];
  outputs: DeploymentOutputView[];
};

export type DeploymentView = DeploymentSnapshot["deployment"];

type UpdateEvent = {
  deployment: DeploymentView;
  logs: DeploymentLogView[];
  outputs?: DeploymentOutputView[];
};

/**
 * Acompanha o andamento de uma implantação via SSE enquanto `active` for verdadeiro.
 * Parte do estado renderizado no servidor (`initial`) e, ao receber `done`,
 * pede ao Next que renderize a página novamente com o resultado final.
 */
export function useDeploymentStream(
  initial: DeploymentStreamState,
  active: boolean,
): DeploymentStreamState {
  const router = useRouter();
  const [seen, setSeen] = useState(initial);
  const [live, setLive] = useState<DeploymentStreamState | null>(null);

  // Uma nova renderização do servidor substitui o estado acumulado pelo stream.
  if (seen !== initial) {
    setSeen(initial);
    setLive(null);
  }

  const deploymentId = initial.deployment?.id;

  useEffect(() => {
    if (!active || deploymentId === undefined) return;

    const source = new EventSource(`/api/deployments/${deploymentId}/stream`);
    const finish = () => {
      source.close();
      router.refresh();
    };

    source.addEventListener("update", (event) => {
      const update = JSON.parse(
        (event as MessageEvent<string>).data,
      ) as UpdateEvent;
      setLive((current) => {
        const base = current ?? initial;
        const known = new Set(base.logs.map((log) => log.id));
        return {
          deployment: update.deployment,
          logs: [
            ...base.logs,
            ...update.logs.filter((log) => !known.has(log.id)),
          ],
          outputs: update.outputs ?? base.outputs,
        };
      });
    });
    source.addEventListener("done", finish);
    source.addEventListener("error", () => source.close());

    return () => source.close();
  }, [active, deploymentId, initial, router]);

  return live ?? initial;
}
