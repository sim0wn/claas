"use client";

import {
  ChevronRightIcon,
  CircleCheckIcon,
  CircleXIcon,
  InfoIcon,
  PlayIcon,
  RefreshCwIcon,
  SendIcon,
  SquareIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useActionState, useEffect } from "react";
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
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemSeparator,
  ItemTitle,
  Textarea,
  Trace,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui";

type DeploymentInfoActionsProps = {
  courseId: string;
  deployment: null | {
    actualCost: number;
    estimatedCost: number;
    expiresAt: string;
    id: number;
    reservedCost: number;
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
        {logs.length > 0 && (
          <Collapsible className="w-full">
            <CollapsibleTrigger
              render={
                <Button
                  className="group w-full justify-start transition-none hover:bg-accent hover:text-accent-foreground"
                  variant={"ghost"}
                >
                  <ChevronRightIcon className="transition-transform group-data-[state=open]:rotate-90" />
                  Visualizar <i>logs</i>
                </Button>
              }
            />
            <CollapsibleContent>
              <Trace>
                {logs.map((log) => (
                  <TraceLine key={log.id}>
                    <TraceIcon>
                      {log.status === "error" ? (
                        <CircleXIcon />
                      ) : log.status === "success" ? (
                        <CircleCheckIcon />
                      ) : (
                        <InfoIcon />
                      )}
                    </TraceIcon>
                    <TraceTitle>
                      <pre>{log.message}</pre>
                    </TraceTitle>
                  </TraceLine>
                ))}
              </Trace>
            </CollapsibleContent>
          </Collapsible>
        )}
      </Item>
    );
  }

  return (
    <>
      <Item variant="outline">
        <ItemHeader></ItemHeader>
        <ItemContent>
          <ItemTitle>
            {deployment.status === "running"
              ? `Em execução até ${new Date(deployment.expiresAt).toLocaleString("pt-BR")}`
              : "Provisionando ambiente"}
          </ItemTitle>
          <ItemDescription>
            Previsto: ${(deployment.estimatedCost / 100).toFixed(2)} ·
            Reservado: ${(deployment.reservedCost / 100).toFixed(2)} ·
            Confirmado: ${(deployment.actualCost / 100).toFixed(2)}
          </ItemDescription>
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
              <input
                name="organizationId"
                type="hidden"
                value={organizationId}
              />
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
              <input
                name="organizationId"
                type="hidden"
                value={organizationId}
              />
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
        <ItemFooter className="flex flex-col">
          {outputs.length > 0 && (
            <ItemGroup>
              {outputs.map((output, index) => (
                <Fragment key={output.key}>
                  <Item>
                    <ItemContent>
                      <ItemTitle>{output.key}</ItemTitle>
                      <ItemDescription>
                        {typeof output.value === "string"
                          ? output.value
                          : JSON.stringify(output.value)}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  {index < outputs.length - 1 && <ItemSeparator />}
                </Fragment>
              ))}
            </ItemGroup>
          )}
          {logs.length > 0 && (
            <Collapsible className="w-full">
              <CollapsibleTrigger
                render={
                  <Button
                    className="group w-full justify-start transition-none hover:bg-accent hover:text-accent-foreground"
                    variant={"ghost"}
                  >
                    <ChevronRightIcon className="transition-transform group-data-[state=open]:rotate-90" />
                    Visualizar <i>logs</i>
                  </Button>
                }
              />
              <CollapsibleContent>
                <Trace>
                  {logs.map((log) => (
                    <TraceLine key={log.id}>
                      <TraceIcon>
                        {log.status === "error" ? (
                          <CircleXIcon />
                        ) : log.status === "success" ? (
                          <CircleCheckIcon />
                        ) : (
                          <InfoIcon />
                        )}
                      </TraceIcon>
                      <TraceTitle>
                        <pre>{log.message}</pre>
                      </TraceTitle>
                    </TraceLine>
                  ))}
                </Trace>
              </CollapsibleContent>
            </Collapsible>
          )}
        </ItemFooter>
      </Item>
      <Card>
        <CardHeader>
          <CardTitle>Submissão</CardTitle>
          <CardDescription>
            As <i>assertions</i> serão executadas no ambiente ativo no envio.
          </CardDescription>
          {submission && (
            <CardAction>
              {submission.score}/100 · {submission.status}
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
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
              {submitPending
                ? "Executando assertions..."
                : "Enviar laboratório"}
            </Button>
          </form>
        </CardContent>
        {submission?.feedbackNotes && (
          <CardFooter>{submission.feedbackNotes}</CardFooter>
        )}
      </Card>
    </>
  );
}
