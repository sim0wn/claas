import { and, asc, eq, isNull } from "drizzle-orm";
import {
  ArrowLeft,
  BookOpenIcon,
  Cloud,
  FlaskConicalOffIcon,
  Play,
} from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { notFound, unauthorized } from "next/navigation";

import {
  Avatar,
  AvatarFallback,
  Badge,
  buttonVariants,
  Card,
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
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  enrollment as enrollmentTable,
  lab as labTable,
  lesson as lessonTable,
  member as memberTable,
  user as userTable,
} from "@/schema";

import { CreateLessonDialog } from "./_components/create-lesson-dialog";
import { DeleteLessonButton } from "./_components/delete-lesson-button";
import { EnrollStudentDialog } from "./_components/enroll-student-dialog";
import { UnenrollStudentButton } from "./_components/unenroll-student-button";

export default async function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const headers = await nextHeaders();

  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const activeOrganization = await auth.api.getFullOrganization({ headers });
  if (!activeOrganization) notFound();

  const { role } = await auth.api.getActiveMemberRole({ headers });

  const [course] = await database
    .select()
    .from(courseTable)
    .where(
      and(
        eq(courseTable.id, courseId),
        eq(courseTable.organizationId, activeOrganization.id),
      ),
    );

  if (!course) notFound();

  const lessons = await database
    .select()
    .from(lessonTable)
    .where(eq(lessonTable.courseId, courseId))
    .orderBy(asc(lessonTable.orderIndex));
  const enrollments = await database
    .select()
    .from(enrollmentTable)
    .innerJoin(memberTable, eq(memberTable.id, enrollmentTable.memberId))
    .innerJoin(userTable, eq(memberTable.userId, userTable.id))
    .where(eq(enrollmentTable.courseId, course.id))
    .orderBy(asc(userTable.fullName));
  const unenrolledMembers = await database
    .select()
    .from(memberTable)
    .innerJoin(userTable, eq(userTable.id, memberTable.userId))
    .leftJoin(
      enrollmentTable,
      and(
        eq(enrollmentTable.memberId, memberTable.id),
        eq(enrollmentTable.courseId, course.id),
      ),
    )
    .where(
      and(
        eq(memberTable.organizationId, activeOrganization.id),
        isNull(enrollmentTable.id),
      ),
    );

  const isStaff =
    role === "owner" || role === "admin" || session?.user.role === "admin";

  return (
    <main className="container mx-auto flex-1 p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b pb-6">
        <div className="flex items-start gap-3">
          <Link
            className={buttonVariants({ size: "icon", variant: "ghost" })}
            href="/organizations/courses"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              {course.code && <Badge variant="outline">{course.code}</Badge>}
              <h1 className="text-2xl font-bold tracking-tight">
                {course.title}
              </h1>
            </div>
            <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
              {course.description}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs className="w-full" defaultValue="curriculum">
        <TabsList>
          <TabsTrigger value="curriculum">
            Lições ({lessons.length})
          </TabsTrigger>
          <TabsTrigger value="students">
            Alunos ({enrollments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent className="flex flex-col gap-4" value="curriculum">
          {lessons.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BookOpenIcon className="size-6" />
                </EmptyMedia>
                <EmptyTitle>Ainda não foi criada nenhuma lição</EmptyTitle>
                <EmptyDescription>
                  Adicione lições para estruturar laboratórios em nuvem e
                  exercícios práticos.
                </EmptyDescription>
              </EmptyHeader>
              {isStaff && (
                <EmptyContent>
                  <CreateLessonDialog courseId={course.id} currentCount={0} />
                </EmptyContent>
              )}
            </Empty>
          ) : (
            lessons.map((lesson, idx) => (
              <Card key={lesson.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Módulo {idx + 1}
                      </span>
                      <CardTitle className="text-xl mt-1">
                        {lesson.title}
                      </CardTitle>
                      {lesson.description && (
                        <CardDescription className="mt-1">
                          {lesson.description}
                        </CardDescription>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        className={buttonVariants({
                          size: "sm",
                          variant: "outline",
                        })}
                        href={`/organizations/courses/${course.id}/lessons/${lesson.id}`}
                      >
                        Veja detalhes sobre o módulo
                      </Link>
                      {isStaff && (
                        <>
                          <CreateLessonDialog
                            courseId={course.id}
                            lesson={lesson}
                          />
                          <DeleteLessonButton
                            courseId={course.id}
                            lessonId={lesson.id}
                            lessonTitle={lesson.title}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <LabList lessonId={lesson.id} />
                </CardContent>
                {isStaff && (
                  <CardFooter className="self-end">
                    <CreateLessonDialog courseId={course.id} />
                  </CardFooter>
                )}
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="students">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Estudantes matriculados</CardTitle>
                  <CardDescription>
                    Estudantes matriculados neste curso com acesso para
                    provisionar os ambientes de laboratórios.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Estudante</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Matriculado em</TableHead>
                    {isStaff && (
                      <TableHead className="text-right">Ações</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.map(({ Enrollment, User }) => (
                    <TableRow key={Enrollment.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Avatar className="size-7">
                            <AvatarFallback className="text-xs">
                              {User?.fullName
                                ? User.fullName.substring(0, 2)
                                : "S"}
                            </AvatarFallback>
                          </Avatar>
                          <span>{User.fullName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {User.email}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className="text-emerald-600 border-emerald-500/30"
                          variant="outline"
                        >
                          Ativo
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {new Date(Enrollment.createdAt).toLocaleDateString()}
                      </TableCell>
                      {isStaff && (
                        <TableCell className="text-right">
                          <UnenrollStudentButton
                            courseId={course.id}
                            memberId={Enrollment.memberId}
                          />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
                {isStaff && (
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={isStaff ? 5 : 4}>
                        <EnrollStudentDialog
                          availableMembers={unenrolledMembers.map(
                            ({ Member, User }) => ({
                              id: Member.id,
                              user: {
                                email: User.email,
                                fullName: User.fullName,
                              },
                            }),
                          )}
                          courseId={course.id}
                        />
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}

async function LabList({ lessonId }: { lessonId: number }) {
  const labs = await database
    .select()
    .from(labTable)
    .innerJoin(lessonTable, eq(labTable.lessonId, lessonTable.id))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .leftJoin(
      cloudCredentialTable,
      eq(cloudCredentialTable.id, labTable.cloudCredentialId),
    )
    .where(eq(lessonTable.id, lessonId));

  const getDifficultyBadge = (d: string) => {
    switch (d) {
      case "challenge":
        return <Badge variant="destructive">Challenge</Badge>;
      case "guided":
        return <Badge variant="secondary">Guided</Badge>;
      default:
        return <Badge variant="outline">Standard</Badge>;
    }
  };

  return labs.length > 0 ? (
    labs.map(({ CloudCredential, Course, Lab, Lesson }) => (
      <div
        className="flex flex-col justify-between rounded-lg border bg-card p-4 transition-all hover:border-primary/50"
        key={Lab.id}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Badge className="uppercase text-[10px]" variant="secondary">
                <Cloud className="mr-1 size-3" />
                {CloudCredential?.name || "Credencial não configurada"}
              </Badge>
              <Badge
                className="text-[10px]"
                variant={Lab.isShared ? "default" : "outline"}
              >
                {Lab.isShared ? "Shared Class Lab" : "Individual Sandbox"}
              </Badge>
            </div>
            {getDifficultyBadge(Lab.difficulty)}
          </div>
          <h4 className="font-semibold text-sm leading-snug">{Lab.title}</h4>
          {Lab.description && (
            <p className="text-xs text-muted-foreground line-clamp-2">
              {Lab.description}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t pt-3">
          <span className="text-[11px] text-muted-foreground">
            TTL: {Lab.ttlMinutes}m • ~$
            {(Lab.estimatedHourlyCost / 100).toFixed(2)}/hr
          </span>
          <Link
            className={buttonVariants({ size: "xs" })}
            href={`/organizations/courses/${Course.id}/lessons/${Lesson.id}/labs/${Lab.id}`}
          >
            Abrir laboratório <Play className="ml-1 size-3" />
          </Link>
        </div>
      </div>
    ))
  ) : (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FlaskConicalOffIcon />
        </EmptyMedia>
        <EmptyTitle>Nenhum laboratório</EmptyTitle>
        <EmptyDescription>
          Essa lição ainda não possui nenhum laboratório.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
