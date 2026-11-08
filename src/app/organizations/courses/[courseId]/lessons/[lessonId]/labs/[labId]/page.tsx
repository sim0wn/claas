import { and, desc, eq, isNull, or } from "drizzle-orm";
import {
  CheckCircle2,
  Clock3,
  FlaskConical,
  Lightbulb,
  ListChecks,
} from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import { notFound, unauthorized } from "next/navigation";
import * as z from "zod";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Item,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Progress,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  assertion as assertionTable,
  course as courseTable,
  deployment as deploymentTable,
  enrollment as enrollmentTable,
  hint as hintTable,
  lab as labTable,
  lesson as lessonTable,
  member as memberTable,
  learningObjective as objectiveTable,
  labSubmission as submissionTable,
  user as userTable,
} from "@/schema";

import { InstructorOversight } from "./_components/instructor-oversight";

export default async function LabOverviewPage({
  params,
}: {
  params: Promise<{
    courseId: string;
    labId: string;
    lessonId: string;
  }>;
}) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const activeOrganization = await auth.api.getOrganization({ headers });
  if (!activeOrganization) notFound();

  const member = await auth.api.getActiveMember({ headers });
  if (!member) unauthorized();

  const parsedParams = z
    .object({
      courseId: z.uuid(),
      labId: z.coerce.number(),
      lessonId: z.coerce.number(),
    })
    .parse(await params);

  const labRecords = await database
    .select({
      courseDescription: courseTable.description,
      courseId: courseTable.id,
      courseTitle: courseTable.title,
      description: labTable.description,
      difficulty: labTable.difficulty,
      estimatedHourlyCost: labTable.estimatedHourlyCost,
      id: labTable.id,
      isShared: labTable.isShared,
      lessonId: lessonTable.id,
      lessonTitle: lessonTable.title,
      title: labTable.title,
      ttlMinutes: labTable.ttlMinutes,
    })
    .from(labTable)
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(labTable.id, parsedParams.labId),
        eq(lessonTable.id, parsedParams.lessonId),
        eq(courseTable.id, parsedParams.courseId),
        eq(courseTable.organizationId, activeOrganization.id),
      ),
    );

  const lab = labRecords[0];
  if (!lab) notFound();

  const [
    objectives,
    assertions,
    hints,
    currentSubmissions,
    currentDeployments,
  ] = await Promise.all([
    database
      .select()
      .from(objectiveTable)
      .where(eq(objectiveTable.labId, lab.id))
      .orderBy(objectiveTable.orderIndex),
    database
      .select()
      .from(assertionTable)
      .where(eq(assertionTable.labId, lab.id))
      .orderBy(assertionTable.orderIndex),
    database
      .select()
      .from(hintTable)
      .where(eq(hintTable.labId, lab.id))
      .orderBy(hintTable.tier),
    database
      .select()
      .from(submissionTable)
      .where(
        and(
          eq(submissionTable.labId, lab.id),
          eq(submissionTable.memberId, member.id),
        ),
      )
      .orderBy(desc(submissionTable.updatedAt))
      .limit(1),
    database
      .select()
      .from(deploymentTable)
      .where(
        and(
          eq(deploymentTable.labId, lab.id),
          eq(deploymentTable.organizationId, activeOrganization.id),
          or(
            eq(deploymentTable.memberId, member.id),
            isNull(deploymentTable.memberId),
          ),
        ),
      )
      .orderBy(desc(deploymentTable.updatedAt))
      .limit(1),
  ]);

  const currentSubmission = currentSubmissions[0];
  const currentDeployment = currentDeployments[0];
  const isStaff =
    member.role === "owner" ||
    member.role === "admin" ||
    session.user.role === "admin";

  const studentDeployments = isStaff
    ? await buildStudentOverview({
        courseId: lab.courseId,
        labId: lab.id,
        organizationId: activeOrganization.id,
      })
    : [];

  const score = currentSubmission?.score ?? 0;
  const completedAssertions =
    currentSubmission?.validationResults?.filter((result) => result.passed)
      .length ?? 0;
  const deploymentStatus = currentDeployment?.status ?? "not_started";

  return (
    <main className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<FlaskConical className="size-4" />}
          label="Ambiente"
          value={formatDeploymentStatus(deploymentStatus)}
        />
        <SummaryCard
          icon={<CheckCircle2 className="size-4" />}
          label="Pontuação"
          value={`${score}/100`}
        />
        <SummaryCard
          icon={<ListChecks className="size-4" />}
          label="Validações"
          value={`${completedAssertions}/${assertions.length}`}
        />
        <SummaryCard
          icon={<Clock3 className="size-4" />}
          label="Duração prevista"
          value={`${lab.ttlMinutes} min`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{lab.title}</CardTitle>
            <CardDescription>
              {lab.description ||
                "Conclua os objetivos, execute as validações e envie sua reflexão."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{lab.difficulty}</Badge>
              <Badge variant="outline">
                {lab.isShared
                  ? "Ambiente compartilhado"
                  : "Ambiente individual"}
              </Badge>
              <Badge variant="outline">
                {lab.courseTitle} · {lab.lessonTitle}
              </Badge>
            </div>

            {currentSubmission && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Progresso da avaliação</span>
                  <span className="text-muted-foreground">{score}%</span>
                </div>
                <Progress value={score} />
              </div>
            )}

            <section className="space-y-3">
              <div>
                <h2 className="font-semibold">Objetivos de aprendizagem</h2>
                <p className="text-sm text-muted-foreground">
                  O que você deverá conseguir realizar neste laboratório.
                </p>
              </div>
              {objectives.length > 0 ? (
                <ItemGroup>
                  {objectives.map((objective) => (
                    <Item key={objective.id}>
                      <ItemMedia variant="icon">
                        <CheckCircle2 className="size-4" />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>{objective.description}</ItemTitle>
                      </ItemContent>
                    </Item>
                  ))}
                </ItemGroup>
              ) : (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  Os objetivos deste laboratório ainda não foram configurados.
                </p>
              )}
            </section>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recursos do laboratório</CardTitle>
            <CardDescription>
              Atalhos e informações para planejar sua execução.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <ResourceRow
              icon={<ListChecks className="size-4" />}
              label="Testes automatizados"
              value={`${assertions.length} configurados`}
            />
            <ResourceRow
              icon={<Lightbulb className="size-4" />}
              label="Dicas"
              value={`${hints.length} disponíveis`}
            />
            <ResourceRow
              icon={<Clock3 className="size-4" />}
              label="Custo previsto"
              value={`$${((lab.estimatedHourlyCost / 100) * (lab.ttlMinutes / 60)).toFixed(2)}`}
            />
            <ResourceRow
              icon={<FlaskConical className="size-4" />}
              label="Status da submissão"
              value={formatSubmissionStatus(currentSubmission?.status)}
            />
          </CardContent>
        </Card>
      </div>

      {isStaff && (
        <InstructorOversight
          courseId={lab.courseId}
          labId={lab.id}
          lessonId={lab.lessonId}
          organizationId={activeOrganization.id}
          studentDeployments={studentDeployments}
        />
      )}
    </main>
  );
}

async function buildStudentOverview({
  courseId,
  labId,
  organizationId,
}: {
  courseId: string;
  labId: number;
  organizationId: string;
}) {
  const [students, deployments, submissions] = await Promise.all([
    database
      .select({
        email: userTable.email,
        fullName: userTable.fullName,
        id: memberTable.id,
      })
      .from(enrollmentTable)
      .innerJoin(memberTable, eq(memberTable.id, enrollmentTable.memberId))
      .innerJoin(userTable, eq(userTable.id, memberTable.userId))
      .where(
        and(
          eq(enrollmentTable.courseId, courseId),
          eq(memberTable.organizationId, organizationId),
        ),
      ),
    database
      .select({
        deploymentId: deploymentTable.id,
        ipAddress: deploymentTable.ipAddress,
        memberId: deploymentTable.memberId,
        status: deploymentTable.status,
        updatedAt: deploymentTable.updatedAt,
      })
      .from(deploymentTable)
      .where(
        and(
          eq(deploymentTable.labId, labId),
          eq(deploymentTable.organizationId, organizationId),
        ),
      )
      .orderBy(desc(deploymentTable.updatedAt)),
    database
      .select()
      .from(submissionTable)
      .where(eq(submissionTable.labId, labId))
      .orderBy(desc(submissionTable.updatedAt)),
  ]);

  return students.map((student) => {
    const deployment = deployments.find(
      (item) => item.memberId === student.id || item.memberId === null,
    );
    const submission = submissions.find((item) => item.memberId === student.id);

    return {
      deploymentId: deployment?.deploymentId,
      ipAddress: deployment?.ipAddress,
      member: {
        id: student.id,
        user: {
          email: student.email,
          fullName: student.fullName,
        },
      },
      status: deployment?.status || "not_started",
      submission: submission
        ? {
            feedbackNotes: submission.feedbackNotes,
            hintsViewed: submission.hintsViewed,
            id: submission.id,
            reflectionNotes: submission.reflectionNotes,
            score: submission.score,
            status: submission.status,
            submittedAt: submission.submittedAt,
          }
        : null,
    };
  });
}

function formatDeploymentStatus(status: string) {
  const labels: Record<string, string> = {
    destroyed: "Encerrado",
    failed: "Falhou",
    not_started: "Não iniciado",
    pending: "Pendente",
    provisioning: "Provisionando",
    running: "Em execução",
  };
  return labels[status] || status;
}

function formatSubmissionStatus(status?: string) {
  const labels: Record<string, string> = {
    in_progress: "Em andamento",
    passed: "Aprovada",
    submitted: "Enviada",
  };
  return labels[status || ""] || "Não iniciada";
}

function ResourceRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">{icon}</div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
