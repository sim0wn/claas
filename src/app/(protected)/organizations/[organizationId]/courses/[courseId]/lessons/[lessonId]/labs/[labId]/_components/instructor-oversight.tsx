"use client";

import { Square, Star } from "lucide-react";
import { useActionState, useState } from "react";

import { gradeSubmissionAction, terminateDeploymentAction } from "@/actions";
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@/components/ui";
import { fieldError, useActionFeedback } from "@/hooks/use-action-feedback";

interface InstructorOversightProps {
  studentDeployments: Array<{
    deploymentId?: null | number;
    member: {
      id: string;
      user: {
        email: string;
        fullName: string;
      };
    };
    status: string;
    submission?: null | {
      feedbackNotes?: null | string;
      hintsViewed: number[];
      id: string;
      reflectionNotes?: null | string;
      score: number;
      status: string;
      submittedAt?: Date | null;
    };
  }>;
}

export function InstructorOversight({
  studentDeployments = [],
}: InstructorOversightProps) {
  const [selectedSubmission, setSelectedSubmission] = useState<null | {
    feedbackNotes: string;
    id: string;
    reflectionNotes?: string;
    score: number;
    studentName: string;
  }>(null);

  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [gradeState, gradeAction, gradePending] = useActionState(
    gradeSubmissionAction,
    null,
  );
  useActionFeedback(gradeState, {
    onSuccess: () => setGradeModalOpen(false),
    success: "Submissão avaliada com sucesso!",
  });

  const handleOpenGrade = (
    item: InstructorOversightProps["studentDeployments"][number],
  ) => {
    if (item.submission) {
      setSelectedSubmission({
        feedbackNotes: item.submission.feedbackNotes || "",
        id: item.submission.id,
        reflectionNotes: item.submission.reflectionNotes || "",
        score: item.submission.score || 0,
        studentName: item.member.user.fullName,
      });
      setGradeModalOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            Acompanhamento em Tempo Real & Livro de Notas da Turma
          </CardTitle>
          <CardDescription>
            Telemetria em tempo real e avaliação de notas para todos os
            laboratórios desta lição.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {studentDeployments.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum aluno iniciou sandbox ou enviou atividades para este
              laboratório ainda.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aluno</TableHead>
                  <TableHead>Status do Sandbox</TableHead>
                  <TableHead>Dicas Usadas</TableHead>
                  <TableHead>Nota</TableHead>
                  <TableHead>Envio</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentDeployments.map((item, idx) => {
                  const isRunning = item.status === "running";
                  const submissionStatus =
                    item.submission?.status || "not_started";
                  const score = item.submission?.score || 0;
                  const hintsCount = item.submission?.hintsViewed?.length || 0;

                  return (
                    <TableRow key={idx}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-7">
                            <AvatarFallback className="text-xs font-semibold">
                              {item.member.user.fullName
                                ? item.member.user.fullName.substring(0, 2)
                                : "A"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-xs leading-none">
                              {item.member.user.fullName}
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {item.member.user.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className="capitalize text-[11px]"
                          variant={
                            isRunning
                              ? "default"
                              : item.status === "provisioning"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {item.status === "running"
                            ? "Em execução"
                            : item.status === "provisioning"
                              ? "Provisionando"
                              : item.status || "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {hintsCount > 0 ? (
                          <Badge
                            className="text-amber-600 border-amber-500/30"
                            variant="outline"
                          >
                            {hintsCount} Nível{hintsCount > 1 ? "s" : ""}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            0
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-semibold">
                        {item.submission ? `${score}/100` : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className="text-[10px] uppercase"
                          variant={
                            submissionStatus === "passed"
                              ? "default"
                              : submissionStatus === "submitted"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {submissionStatus === "passed"
                            ? "Aprovado"
                            : submissionStatus === "submitted"
                              ? "Enviado"
                              : "Em andamento"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.submission && (
                            <Button
                              onClick={() => handleOpenGrade(item)}
                              size="sm"
                              variant="outline"
                            >
                              <Star className="mr-1 size-3 text-amber-500" />{" "}
                              Avaliar
                            </Button>
                          )}
                          {isRunning && item.deploymentId && (
                            <TerminateStudentEnvironment
                              deploymentId={item.deploymentId}
                            />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modal de Avaliação */}
      {selectedSubmission && (
        <Dialog onOpenChange={setGradeModalOpen} open={gradeModalOpen}>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle>Avaliar Submissão do Laboratório</DialogTitle>
              <DialogDescription>
                Revise as notas de reflexão e atribua a pontuação final para{" "}
                {selectedSubmission.studentName}.
              </DialogDescription>
            </DialogHeader>

            <form action={gradeAction}>
              <input
                name="submissionId"
                type="hidden"
                value={selectedSubmission.id}
              />
              <FieldGroup className="space-y-4 py-2">
                {selectedSubmission.reflectionNotes && (
                  <div className="rounded-lg border bg-muted/40 p-3 space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Notas de Reflexão do Aluno:
                    </span>
                    <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                      {selectedSubmission.reflectionNotes}
                    </p>
                  </div>
                )}

                <Field data-invalid={Boolean(fieldError(gradeState, "score"))}>
                  <FieldLabel htmlFor="grade-score">
                    Pontuação (0 - 100)
                  </FieldLabel>
                  <Input
                    defaultValue={selectedSubmission.score}
                    id="grade-score"
                    max={100}
                    min={0}
                    name="score"
                    required
                    type="number"
                  />
                  <FieldError errors={fieldError(gradeState, "score")} />
                </Field>

                <Field
                  data-invalid={Boolean(
                    fieldError(gradeState, "feedbackNotes"),
                  )}
                >
                  <FieldLabel htmlFor="grade-feedback">
                    Feedback do Professor
                  </FieldLabel>
                  <Textarea
                    defaultValue={selectedSubmission.feedbackNotes}
                    id="grade-feedback"
                    name="feedbackNotes"
                    placeholder="Feedback construtivo, comentários de revisão de código ou recomendações..."
                    rows={3}
                  />
                </Field>
              </FieldGroup>

              <DialogFooter className="mt-6">
                <Button
                  disabled={gradePending}
                  onClick={() => setGradeModalOpen(false)}
                  type="button"
                  variant="outline"
                >
                  Cancelar
                </Button>
                <Button disabled={gradePending} type="submit">
                  {gradePending ? "Salvando..." : "Salvar Nota & Feedback"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function TerminateStudentEnvironment({
  deploymentId,
}: {
  deploymentId: number;
}) {
  const [state, formAction, pending] = useActionState(
    terminateDeploymentAction,
    null,
  );
  useActionFeedback(state, { success: "Ambiente do aluno encerrado." });

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          !confirm("Forçar o encerramento do ambiente sandbox deste aluno?")
        ) {
          event.preventDefault();
        }
      }}
    >
      <input name="deploymentId" type="hidden" value={deploymentId} />
      <Button
        className="text-destructive hover:bg-destructive/10"
        disabled={pending}
        size="sm"
        type="submit"
        variant="ghost"
      >
        <Square className="mr-1 size-3" /> Encerrar
      </Button>
    </form>
  );
}
