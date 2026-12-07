/** Construtores de rotas da aplicação (únicas fontes de links e `revalidatePath`). */

export type LabTab = "assertions" | "forum" | "hints" | "terminal";
type CourseScope = { courseId: string; organizationId: string };
type LabScope = LessonScope & { labId: number };

type LessonScope = CourseScope & { lessonId: number };

export const organizationPath = (organizationId: string) =>
  `/organizations/${organizationId}`;

export const coursesPath = (organizationId: string) =>
  `${organizationPath(organizationId)}/courses`;

export const coursePath = ({ courseId, organizationId }: CourseScope) =>
  `${coursesPath(organizationId)}/${courseId}`;

export const lessonPath = (scope: LessonScope) =>
  `${coursePath(scope)}/lessons/${scope.lessonId}`;

export const labPath = (scope: LabScope, tab?: LabTab) =>
  `${lessonPath(scope)}/labs/${scope.labId}${tab ? `/${tab}` : ""}`;
