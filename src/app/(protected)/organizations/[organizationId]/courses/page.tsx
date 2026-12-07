import { asc, count, eq } from "drizzle-orm";
import { ArrowRight, BookOpen, Users } from "lucide-react";
import Link from "next/link";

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
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import {
  course as courseTable,
  enrollment as enrollmentTable,
  lesson as lessonTable,
  organization as organizationTable,
} from "@/schema";

import { CreateCourseDialog } from "./_components/create-course-dialog";
import { DeleteCourseButton } from "./_components/delete-course-button";

export default async function CoursesPage({
  params,
}: PageProps<"/organizations/[organizationId]/courses">) {
  const { organizationId } = await params;
  const { isStaff, member } = await requireMembership(organizationId);

  const [organization] = await database
    .select({ name: organizationTable.name })
    .from(organizationTable)
    .where(eq(organizationTable.id, organizationId));

  const courses = await database
    .select()
    .from(courseTable)
    .where(eq(courseTable.organizationId, organizationId))
    .orderBy(asc(courseTable.title));

  const enrolledCourseIds = new Set(
    isStaff || !member
      ? []
      : (
          await database
            .select({ courseId: enrollmentTable.courseId })
            .from(enrollmentTable)
            .where(eq(enrollmentTable.memberId, member.id))
        ).map(({ courseId }) => courseId),
  );
  const visibleCourses = isStaff
    ? courses
    : courses.filter((course) => enrolledCourseIds.has(course.id));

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
        {isStaff && <CreateCourseDialog organizationId={organizationId} />}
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
              <CreateCourseDialog organizationId={organizationId} />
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
                      <CreateCourseDialog
                        course={course}
                        organizationId={organizationId}
                      />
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
                  href={`/organizations/${organizationId}/courses/${course.id}`}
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
