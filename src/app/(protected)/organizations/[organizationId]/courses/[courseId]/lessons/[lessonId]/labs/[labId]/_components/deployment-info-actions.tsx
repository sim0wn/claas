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
import { Fragment, useActionState, useMemo } from "react";

import {
  deployLabAction,
  restartDeploymentAction,
  submitLabAction,
  terminateDeploymentAction,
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
import { useActionFeedback } from "@/hooks/use-action-feedback";
import {
  type DeploymentStreamState,
  useDeploymentStream,
} from "@/hooks/use-deployment-stream";
import { isDeploymentInProgress } from "@/lib/deployment-status";

type DeploymentInfoActionsProps = DeploymentStreamState & {
  labId: number;
  submission: null | {
    feedbackNotes: null | string;
    reflectionNotes: null | string;
    score: number;
    status: string;
  };
};

const withMessage = (data: { message: string }) => data.message;

export function DeploymentInfoActions({
  deployment: initialDeployment,
  labId,
  logs: initialLogs,
  outputs: initialOutputs,
  submission,
}: DeploymentInfoActionsProps) {
  const [deployState, deployFormAction, deployPending] = useActionState(
    deployLabAction,
    null,
  );
  const [restartState, restartFormAction, restartPending] = useActionState(
    restartDeploymentAction,
    null,
  );
  const [terminateState, terminateFormAction, terminatePending] =
    useActionState(terminateDeploymentAction, null);
  const [submitState, submitFormAction, submitPending] = useActionState(
    submitLabAction,
    null,
  );
  useActionFeedback(deployState, { success: withMessage });
  useActionFeedback(restartState, { success: withMessage });
  useActionFeedback(terminateState, { success: withMessage });
  useActionFeedback(submitState, {
    success: "Laboratório enviado para avaliação.",
  });

  const initial = useMemo(
    () => ({
      deployment: initialDeployment,
      logs: initialLogs,
      outputs: initialOutputs,
    }),
    [initialDeployment, initialLogs, initialOutputs],
  );
  const deploymentIsPending = Boolean(
    initialDeployment && isDeploymentInProgress(initialDeployment.status),
  );
  const { deployment, logs, outputs } = useDeploymentStream(
    initial,
    deploymentIsPending,
  );

  const actionPending =
    deployPending || restartPending || terminatePending || submitPending;
  const deploymentIsRunning = deployment?.status === "running";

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
              <input name="deploymentId" type="hidden" value={deployment.id} />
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
              <input name="deploymentId" type="hidden" value={deployment.id} />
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
                      {output.description && (
                        <ItemDescription>{output.description}</ItemDescription>
                      )}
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
            <input name="labId" type="hidden" value={labId} />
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
