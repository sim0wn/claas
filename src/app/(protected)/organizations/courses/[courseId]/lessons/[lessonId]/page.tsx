import { and, eq } from "drizzle-orm";
import { ArrowLeft, Cpu, Play } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { forbidden, notFound, unauthorized } from "next/navigation";
import * as z from "zod";

import {
  Button,
  buttonVariants,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  lab as labTable,
  lesson as lessonTable,
} from "@/schema";

import { DeleteLabButton } from "./_components/delete-lab-button";
import { EditLabDialog } from "./_components/edit-lab-dialog";

export default async function LessonPage({
  params,
}: {
  params: Promise<{
    courseId: string;
    lessonId: string;
  }>;
}) {
  const awaitedParams = await params;
  const headers = await nextHeaders();

  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const member = await auth.api.getActiveMember({ headers });
  if (!member) forbidden();

  const currentOrganization = await auth.api.getOrganization({ headers });
  if (!currentOrganization) notFound();

  const { courseId, lessonId } = z
    .object({ courseId: z.uuid(), lessonId: z.string().transform(Number) })
    .parse(awaitedParams);

  const courseRecords = await database
    .select()
    .from(courseTable)
    .where(
      and(
        eq(courseTable.id, courseId),
        eq(courseTable.organizationId, currentOrganization.id),
      ),
    );

  const lessonRecords = await database
    .select()
    .from(lessonTable)
    .where(
      and(eq(lessonTable.id, lessonId), eq(lessonTable.courseId, courseId)),
    );

  if (courseRecords.length === 0 || lessonRecords.length === 0) {
    return notFound();
  }

  const labRecords = await database
    .select()
    .from(labTable)
    .where(eq(labTable.lessonId, lessonId));
  const cloudCredentials = await database
    .select({
      id: cloudCredentialTable.id,
      isActive: cloudCredentialTable.isActive,
      name: cloudCredentialTable.name,
      provider: cloudCredentialTable.provider,
      region: cloudCredentialTable.region,
    })
    .from(cloudCredentialTable)
    .where(
      and(
        eq(cloudCredentialTable.organizationId, currentOrganization.id),
        eq(cloudCredentialTable.isActive, true),
      ),
    );

  const isStaff =
    member.role === "owner" ||
    member.role === "admin" ||
    session.user.role === "admin";

  const [course] = courseRecords;
  const [lesson] = lessonRecords;

  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b pb-6">
        <div className="flex items-start gap-3">
          <Link
            className={buttonVariants({ size: "icon", variant: "ghost" })}
            href={`/organizations/courses/${course.id}`}
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Módulo {lesson.orderIndex}
            </span>
            <h1 className="text-2xl font-bold tracking-tight mt-1">
              {lesson.title}
            </h1>
            {lesson.description && (
              <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
                {lesson.description}
              </p>
            )}
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Laboratórios Práticos</CardTitle>
          {isStaff && (
            <CardAction>
              <EditLabDialog
                cloudCredentials={cloudCredentials}
                courseId={course.id}
                lessonId={lesson.id}
              />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {labRecords.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <Cpu className="size-6" />
                </EmptyMedia>
                <EmptyTitle>Nenhum Laboratório Configurado</EmptyTitle>
                <EmptyDescription>
                  Este módulo ainda não possui laboratórios práticos
                  configurados.
                </EmptyDescription>
              </EmptyHeader>
              {isStaff && (
                <EmptyContent>
                  <EditLabDialog
                    cloudCredentials={cloudCredentials}
                    courseId={course.id}
                    lessonId={lesson.id}
                  />
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {labRecords.map((lab) => (
                <Card key={lab.id}>
                  <CardHeader>
                    <CardTitle>{lab.title}</CardTitle>
                    <CardDescription className="line-clamp-3">
                      {lab.description}
                    </CardDescription>
                    <CardAction>
                      <div className="flex items-center gap-2">
                        <EditLabDialog
                          cloudCredentials={cloudCredentials}
                          courseId={course.id}
                          lab={lab}
                          labId={lab.id}
                          lessonId={lesson.id}
                        />
                        {isStaff && (
                          <DeleteLabButton
                            courseId={course.id}
                            labId={lab.id}
                            labTitle={lab.title}
                            lessonId={lesson.id}
                          />
                        )}
                      </div>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Tempo de Vida (TTL):</span>
                      <span className="font-semibold text-foreground">
                        {lab.ttlMinutes} minutos
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Custo Estimado:</span>
                      <span className="font-semibold text-foreground">
                        ~${(lab.estimatedHourlyCost / 100).toFixed(2)} / hora
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Dificuldade:</span>
                      <span className="font-semibold text-foreground">
                        {lab.difficulty}
                      </span>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button
                      className="w-full"
                      nativeButton={false}
                      render={
                        <Link
                          href={`/organizations/courses/${course.id}/lessons/${lesson.id}/labs/${lab.id}`}
                        />
                      }
                    >
                      Acessar Laboratório <Play className="ml-2 size-4" />
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
