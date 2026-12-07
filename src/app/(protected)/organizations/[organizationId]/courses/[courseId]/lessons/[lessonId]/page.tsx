import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, Cpu, Play } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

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
  SortableHandle,
} from "@/components/ui";
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { coursePath, labPath } from "@/lib/paths";
import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  lab as labTable,
  lesson as lessonTable,
} from "@/schema";

import { SortableLabList } from "../../_components/sortable-lab-list";
import { DeleteLabButton } from "./_components/delete-lab-button";
import { EditLabDialog } from "./_components/edit-lab-dialog";

export default async function LessonPage({
  params,
}: PageProps<"/organizations/[organizationId]/courses/[courseId]/lessons/[lessonId]">) {
  const { courseId, lessonId: lessonParam, organizationId } = await params;
  const { isStaff } = await requireMembership(organizationId);

  const lessonId = Number(lessonParam);
  if (!Number.isInteger(lessonId)) notFound();

  const [record] = await database
    .select({ lesson: lessonTable })
    .from(lessonTable)
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(lessonTable.id, lessonId),
        eq(courseTable.id, courseId),
        eq(courseTable.organizationId, organizationId),
      ),
    );
  if (!record) notFound();
  const { lesson } = record;

  const [siblings, labRecords] = await Promise.all([
    database
      .select({ id: lessonTable.id })
      .from(lessonTable)
      .where(eq(lessonTable.courseId, courseId))
      .orderBy(asc(lessonTable.orderIndex), asc(lessonTable.id)),
    database
      .select()
      .from(labTable)
      .where(eq(labTable.lessonId, lessonId))
      .orderBy(asc(labTable.orderIndex), asc(labTable.id)),
  ]);
  const position = siblings.findIndex(({ id }) => id === lessonId) + 1;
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
        eq(cloudCredentialTable.organizationId, organizationId),
        eq(cloudCredentialTable.isActive, true),
      ),
    );

  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b pb-6">
        <div className="flex items-start gap-3">
          <Link
            className={buttonVariants({ size: "icon", variant: "ghost" })}
            href={coursePath({ courseId, organizationId })}
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Módulo {position}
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
                    lessonId={lesson.id}
                  />
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <SortableLabList
              canReorder={isStaff}
              items={labRecords.map((lab) => ({
                content: (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-1">
                        <SortableHandle
                          aria-label="Reordenar laboratório"
                          className="-ml-2 size-6"
                        />
                        {lab.title}
                      </CardTitle>
                      <CardDescription className="line-clamp-3">
                        {lab.description}
                      </CardDescription>
                      <CardAction>
                        <div className="flex items-center gap-2">
                          {isStaff && (
                            <>
                              <EditLabDialog
                                cloudCredentials={cloudCredentials}
                                lab={lab}
                                labId={lab.id}
                                lessonId={lesson.id}
                              />
                              <DeleteLabButton
                                labId={lab.id}
                                labTitle={lab.title}
                              />
                            </>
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
                            href={labPath({
                              courseId,
                              labId: lab.id,
                              lessonId,
                              organizationId,
                            })}
                          />
                        }
                      >
                        Acessar Laboratório <Play className="ml-2 size-4" />
                      </Button>
                    </CardFooter>
                  </Card>
                ),
                id: lab.id,
              }))}
              lessonId={lesson.id}
            />
          )}
        </CardContent>
      </Card>
    </main>
  );
}
