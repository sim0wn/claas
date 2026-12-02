"use client";

import { PlayIcon, RefreshCwIcon, SendIcon, SquareIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import {
  deployLabAction,
  type DeployLabState,
  restartDeploymentAction,
  type RestartDeploymentState,
  submitLabAction,
  type SubmitLabState,
  terminateDeploymentAction,
  type TerminateDeploymentState,
} from "@/actions";
import {
  Button,
  ButtonGroup,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemTitle,
  Textarea,
  Trace,
  TraceLine,
  TraceTitle,
} from "@/components/ui";

type DeploymentInfoActionsProps = {
  courseId: string;
  deployment: null | {
    actualCost: number;
    endpointUrl: null | string;
    estimatedCost: number;
    expiresAt: string;
    id: number;
    ipAddress: null | string;
    reservedCost: number;
    sshCommand: null | string;
    status: string;
  };
  labId: number;
  lessonId: number;
  logs: Array<{
    id: number;
    message: string;
    status: string;
  }>;
  organizationId: string;
  outputs: Array<{ key: string; value: unknown }>;
  submission: null | {
    feedbackNotes: null | string;
    reflectionNotes: null | string;
    score: number;
    status: string;
  };
};

const initialDeployState: DeployLabState = {};
const initialRestartState: RestartDeploymentState = {};
const initialTerminateState: TerminateDeploymentState = {};
const initialSubmitState: SubmitLabState = { success: false };

export function DeploymentInfoActions({
  courseId,
  deployment,
  labId,
  lessonId,
  logs,
  organizationId,
  outputs,
  submission,
}: DeploymentInfoActionsProps) {
  const router = useRouter();
  const [deployState, deployFormAction, deployPending] = useActionState(
    deployLabAction,
    initialDeployState,
  );
  const [restartState, restartFormAction, restartPending] = useActionState(
    restartDeploymentAction,
    initialRestartState,
  );
  const [terminateState, terminateFormAction, terminatePending] =
    useActionState(terminateDeploymentAction, initialTerminateState);
  const [submitState, submitFormAction, submitPending] = useActionState(
    submitLabAction.bind(null, labId, organizationId),
    initialSubmitState,
  );

  const deploymentIsPending =
    deployment?.status === "pending" || deployment?.status === "provisioning";

  useEffect(() => {
    if (!deployPending && !deploymentIsPending) return;

    const intervalId = window.setInterval(() => router.refresh(), 5000);
    return () => window.clearInterval(intervalId);
  }, [deployPending, deploymentIsPending, router]);

  useEffect(() => {
    const state = deployState.success
      ? deployState
      : restartState.success
        ? restartState
        : terminateState.success
          ? terminateState
          : submitState.success
            ? submitState
            : null;

    if (state) {
      toast.success(
        "status" in state && state.status === "destroyed"
          ? "Ambiente encerrado."
          : "success" in state && !("status" in state)
            ? "Laboratório enviado para avaliação."
          : "Operação de deployment concluída.",
      );
      router.refresh();
      return;
    }

    const error =
      deployState.error ||
      restartState.error ||
      terminateState.error ||
      submitState.error ||
      Object.values(submitState.errors ?? {}).flat()[0];
    if (error) {
      toast.error(error);
      if (deployState.deploymentId || restartState.deploymentId) {
        router.refresh();
      }
    }
  }, [deployState, restartState, submitState, terminateState, router]);

  const actionPending =
    deployPending || restartPending || terminatePending || submitPending;
  const deploymentIsRunning = deployment?.status === "running";

  const deploymentFields = (
    <input name="courseId" type="hidden" value={courseId} />
  );

  if (!deploymentIsRunning) {
    return (
      <Item>
        <ItemContent>
          <ItemTitle>
            {deployment
              ? `Ambiente ${deployment.status}`
              : "Nenhuma instância em execução"}
          </ItemTitle>
          <ItemDescription>
            {deploymentIsPending
              ? "O ambiente está sendo preparado. O status e os logs serão atualizados automaticamente."
              : "Inicie um ambiente sandbox para este laboratório."}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <form action={deployFormAction}>
            {deploymentFields}
            <input name="labId" type="hidden" value={labId} />
            <Button
              disabled={actionPending || deploymentIsPending}
              type="submit"
            >
              <PlayIcon />
              {deploymentIsPending ? "Provisionando..." : "Iniciar"}
            </Button>
          </form>
        </ItemActions>
        {logs.length > 0 && <DeploymentLogs logs={logs} />}
      </Item>
    );
  }

  return (
    <Item>
      <ItemContent>
        <ItemTitle>
          {deployment.ipAddress ||
            deployment.endpointUrl ||
            "Provisionando ambiente"}
        </ItemTitle>
        <ItemDescription>
          Status: {deployment.status} · Expira em{" "}
          {new Date(deployment.expiresAt).toLocaleString("pt-BR")}
        </ItemDescription>
        <ItemDescription>
          Previsto: ${(deployment.estimatedCost / 100).toFixed(2)} · Reservado:
          ${(deployment.reservedCost / 100).toFixed(2)} · Confirmado: $
          {(deployment.actualCost / 100).toFixed(2)}
        </ItemDescription>
        {deployment.sshCommand && (
          <code className="text-xs text-muted-foreground">
            {deployment.sshCommand}
          </code>
        )}
        {outputs.length > 0 && (
          <div className="space-y-1 text-xs">
            <p className="font-medium">Outputs do Terraform</p>
            {outputs.map((output) => (
              <div className="flex gap-2" key={output.key}>
                <span className="font-mono">{output.key}:</span>
                <span className="break-all text-muted-foreground">
                  {typeof output.value === "string"
                    ? output.value
                    : JSON.stringify(output.value)}
                </span>
              </div>
            ))}
          </div>
        )}
      </ItemContent>
      <ItemActions>
        <ButtonGroup>
          <form
            action={restartFormAction}
            onSubmit={(event) => {
              if (!confirm("Reiniciar o ambiente sandbox?")) {
                event.preventDefault();
              }
            }}
          >
            {deploymentFields}
            <input name="deploymentId" type="hidden" value={deployment.id} />
            <input name="labId" type="hidden" value={labId} />
            <input name="lessonId" type="hidden" value={lessonId} />
            <input name="organizationId" type="hidden" value={organizationId} />
            <Button
              disabled={actionPending}
              size="sm"
              type="submit"
              variant="outline"
            >
              <RefreshCwIcon />
              Reiniciar
            </Button>
          </form>
          <form
            action={terminateFormAction}
            onSubmit={(event) => {
              if (!confirm("Encerrar o ambiente sandbox?")) {
                event.preventDefault();
              }
            }}
          >
            {deploymentFields}
            <input name="deploymentId" type="hidden" value={deployment.id} />
            <input name="labId" type="hidden" value={labId} />
            <input name="lessonId" type="hidden" value={lessonId} />
            <input name="organizationId" type="hidden" value={organizationId} />
            <Button
              disabled={actionPending}
              size="sm"
              type="submit"
              variant="destructive"
            >
              <SquareIcon />
              Terminar
            </Button>
          </form>
        </ButtonGroup>
      </ItemActions>
      <ItemFooter className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <ItemTitle>Submissão</ItemTitle>
            <ItemDescription>
              As assertions serão executadas no ambiente ativo no envio.
            </ItemDescription>
          </div>
          {submission && (
            <span className="text-sm text-muted-foreground">
              {submission.score}/100 · {submission.status}
            </span>
          )}
        </div>
        {submission?.feedbackNotes && (
          <p className="rounded-md border bg-muted/40 p-3 text-sm">
            {submission.feedbackNotes}
          </p>
        )}
        <form action={submitFormAction} className="space-y-2">
          <Textarea
            defaultValue={submission?.reflectionNotes ?? ""}
            name="reflectionNotes"
            placeholder="Descreva como você configurou a infraestrutura e o que aprendeu..."
            required
            rows={4}
          />
          <Button disabled={actionPending} type="submit">
            <SendIcon />
            {submitPending ? "Executando assertions..." : "Enviar laboratório"}
          </Button>
        </form>
      </ItemFooter>
      {logs.length > 0 && <DeploymentLogs logs={logs} />}
    </Item>
  );
}

function DeploymentLogs({
  logs,
}: {
  logs: DeploymentInfoActionsProps["logs"];
}) {
  return (
    <ItemFooter>
      <Trace>
        {logs.map((log) => (
          <TraceLine key={log.id}>
            <TraceTitle>{log.message}</TraceTitle>
          </TraceLine>
        ))}
      </Trace>
    </ItemFooter>
  );
}
