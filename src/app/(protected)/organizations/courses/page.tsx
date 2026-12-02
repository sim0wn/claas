import { and, asc, count, eq } from "drizzle-orm";
import { ArrowRight, BookOpen, Users } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { notFound, unauthorized } from "next/navigation";

import {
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
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  course as courseTable,
  enrollment as enrollmentTable,
  lesson as lessonTable,
  member as memberTable,
} from "@/schema";

import { CreateCourseDialog } from "../_components/create-course-dialog";
import { DeleteCourseButton } from "./_components/delete-course-button";

export default async function CoursesPage() {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) notFound();

  const { role } = await auth.api.getActiveMemberRole({ headers });
  const isStaff =
    role === "owner" || role === "admin" || session.user.role === "admin";

  const courses = await database
    .select()
    .from(courseTable)
    .where(eq(courseTable.organizationId, organization.id))
    .orderBy(asc(courseTable.title));

  const visibleCourses = isStaff
    ? courses
    : (
        await database
          .select({ courseId: enrollmentTable.courseId })
          .from(enrollmentTable)
          .innerJoin(memberTable, eq(memberTable.id, enrollmentTable.memberId))
          .where(
            and(
              eq(memberTable.userId, session.user.id),
              eq(memberTable.organizationId, organization.id),
            ),
          )
      )
        .map(({ courseId }) => courses.find((course) => course.id === courseId))
        .filter((course): course is (typeof courses)[number] =>
          Boolean(course),
        );

  const courseStats = await Promise.all(
    visibleCourses.map(async (course) => {
      const [lessonStats, enrollmentStats] = await Promise.all([
        database
          .select({ count: count() })
          .from(lessonTable)
          .where(eq(lessonTable.courseId, course.id)),
        database
          .select({ count: count() })
          .from(enrollmentTable)
          .where(eq(enrollmentTable.courseId, course.id)),
      ]);

      return {
        course,
        enrollmentCount: enrollmentStats[0]?.count ?? 0,
        lessonCount: lessonStats[0]?.count ?? 0,
      };
    }),
  );

  return (
    <main className="container mx-auto flex-1 space-y-8 p-6 md:p-8">
      <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="outline">{organization.name}</Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Cursos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isStaff
              ? "Gerencie a grade curricular, as matrículas e os laboratórios da organização."
              : "Acesse os cursos em que você está matriculado."}
          </p>
        </div>
        {isStaff && <CreateCourseDialog />}
      </div>

      {courseStats.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpen className="size-6" />
            </EmptyMedia>
            <EmptyTitle>
              {isStaff
                ? "Nenhum curso disponível"
                : "Nenhuma matrícula encontrada"}
            </EmptyTitle>
            <EmptyDescription>
              {isStaff
                ? "Crie um curso para estruturar módulos, laboratórios e atividades práticas."
                : "Quando você for matriculado em um curso, ele aparecerá nesta página."}
            </EmptyDescription>
          </EmptyHeader>
          {isStaff && (
            <EmptyContent>
              <CreateCourseDialog />
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courseStats.map(({ course, enrollmentCount, lessonCount }) => (
            <Card className="flex flex-col justify-between" key={course.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  {course.code ? (
                    <Badge variant="outline">{course.code}</Badge>
                  ) : (
                    <span />
                  )}
                  {isStaff && (
                    <div className="flex gap-2">
                      <CreateCourseDialog course={course} />
                      <DeleteCourseButton
                        courseId={course.id}
                        courseTitle={course.title}
                      />
                    </div>
                  )}
                </div>
                <CardTitle className="mt-2 text-lg">{course.title}</CardTitle>
                <CardDescription className="line-clamp-3">
                  {course.description || "Sem descrição cadastrada."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="size-3.5" /> {lessonCount} módulos
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" /> {enrollmentCount} alunos
                </span>
              </CardContent>
              <CardFooter className="border-t pt-4">
                <Link
                  className={buttonVariants({ className: "w-full" })}
                  href={`/organizations/courses/${course.id}`}
                >
                  Visualizar curso <ArrowRight className="ml-2 size-4" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
