import "server-only";
import { and, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { forbidden, notFound, unauthorized } from "next/navigation";
import { cache } from "react";

import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  deployment as deploymentTable,
  discussionThread as discussionThreadTable,
  enrollment as enrollmentTable,
  labSubmission as labSubmissionTable,
  lab as labTable,
  lesson as lessonTable,
  member as memberTable,
} from "@/schema";

import { auth } from "./auth";
import { database } from "./database";

export type MembershipContext = {
  isStaff: boolean;
  /** `null` apenas para admins globais que não pertencem à organização. */
  member: null | typeof memberTable.$inferSelect;
  organizationId: string;
} & SessionContext;

export type SessionContext = {
  isGlobalAdmin: boolean;
  session: NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;
  user: SessionData["user"];
};

type AccessOptions = { staff?: boolean };

type SessionData = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

const STAFF_ROLES = new Set(["admin", "owner"]);

/** Sessão do usuário atual. Sem sessão, interrompe com 401. */
export const requireSession = cache(async (): Promise<SessionContext> => {
  const session = await auth.api.getSession({ headers: await nextHeaders() });
  if (!session) unauthorized();
  return {
    isGlobalAdmin: session.user.role === "admin",
    session,
    user: session.user,
  };
});

/**
 * Garante que o usuário pertence à organização informada (ou é admin global).
 * Não-membros recebem 404 para não revelar a existência da organização.
 */
export const requireMembership = cache(
  async (
    organizationId: string,
    staff: boolean = false,
  ): Promise<MembershipContext> => {
    const context = await requireSession();
    const [member] = await database
      .select()
      .from(memberTable)
      .where(
        and(
          eq(memberTable.organizationId, organizationId),
          eq(memberTable.userId, context.user.id),
        ),
      );

    if (!member && !context.isGlobalAdmin) notFound();

    const isStaff =
      context.isGlobalAdmin || (member ? STAFF_ROLES.has(member.role) : false);
    if (staff && !isStaff) forbidden();

    return {
      ...context,
      isStaff,
      member: member ?? null,
      organizationId,
    };
  },
);

export async function requireCloudCredentialAccess(
  cloudCredentialId: string,
  options: AccessOptions = {},
) {
  const [row] = await database
    .select({ organizationId: cloudCredentialTable.organizationId })
    .from(cloudCredentialTable)
    .where(eq(cloudCredentialTable.id, cloudCredentialId));
  if (!row) notFound();
  return requireMembership(row.organizationId, options.staff);
}

export async function requireCourseAccess(
  courseId: string,
  options: AccessOptions = {},
) {
  const [row] = await database
    .select({ organizationId: courseTable.organizationId })
    .from(courseTable)
    .where(eq(courseTable.id, courseId));
  if (!row) notFound();
  return {
    ...(await requireMembership(row.organizationId, options.staff)),
    courseId,
  };
}

export async function requireDeploymentAccess(
  deploymentId: number,
  options: {
    /** Exige ser da equipe ou dono da implantação (reiniciar/encerrar). */
    manage?: boolean;
  } & AccessOptions = {},
) {
  const [row] = await database
    .select({
      courseId: lessonTable.courseId,
      labId: deploymentTable.labId,
      lessonId: labTable.lessonId,
      memberId: deploymentTable.memberId,
      organizationId: deploymentTable.organizationId,
    })
    .from(deploymentTable)
    .innerJoin(labTable, eq(labTable.id, deploymentTable.labId))
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .where(eq(deploymentTable.id, deploymentId));
  if (!row) notFound();

  const context = await requireMembership(row.organizationId, options.staff);
  const isOwner = row.memberId !== null && row.memberId === context.member?.id;
  // Implantações individuais só são visíveis ao dono e à equipe.
  if (row.memberId !== null && !isOwner && !context.isStaff) notFound();
  if (options.manage && !context.isStaff && !isOwner) forbidden();

  return {
    ...context,
    courseId: row.courseId,
    deploymentId,
    labId: row.labId,
    lessonId: row.lessonId,
    memberId: row.memberId,
  };
}

export async function requireLabAccess(
  labId: number,
  options: AccessOptions = {},
) {
  const [row] = await database
    .select({
      courseId: lessonTable.courseId,
      lessonId: labTable.lessonId,
      organizationId: courseTable.organizationId,
    })
    .from(labTable)
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(eq(labTable.id, labId));
  if (!row) notFound();
  const context = await requireMembership(row.organizationId, options.staff);
  return { ...context, courseId: row.courseId, labId, lessonId: row.lessonId };
}

/**
 * Valida a cadeia completa da URL (organização → curso → aula → laboratório) e a
 * participação do usuário. Qualquer segmento que não pertença ao anterior resulta em 404.
 */
export const requireLabRoute = cache(
  async (
    organizationId: string,
    courseId: string,
    lessonParam: string,
    labParam: string,
  ) => {
    const context = await requireMembership(organizationId);
    const lessonId = Number(lessonParam);
    const labId = Number(labParam);
    if (!Number.isInteger(lessonId) || !Number.isInteger(labId)) notFound();

    const [row] = await database
      .select({ id: labTable.id })
      .from(labTable)
      .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
      .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
      .where(
        and(
          eq(labTable.id, labId),
          eq(lessonTable.id, lessonId),
          eq(courseTable.id, courseId),
          eq(courseTable.organizationId, organizationId),
        ),
      );
    if (!row) notFound();
    return { ...context, courseId, labId, lessonId };
  },
);

/** Aluno só acessa o laboratório se estiver matriculado no curso (equipe sempre acessa). */
export async function requireLabParticipation(labId: number) {
  const context = await requireLabAccess(labId);
  if (context.isStaff || !context.member) {
    return { ...context, enrollmentId: null };
  }
  const [row] = await database
    .select({ id: enrollmentTable.id })
    .from(enrollmentTable)
    .where(
      and(
        eq(enrollmentTable.courseId, context.courseId),
        eq(enrollmentTable.memberId, context.member.id),
        eq(enrollmentTable.status, "active"),
      ),
    );
  if (!row) forbidden();
  return { ...context, enrollmentId: row.id };
}

export async function requireLessonAccess(
  lessonId: number,
  options: AccessOptions = {},
) {
  const [row] = await database
    .select({
      courseId: lessonTable.courseId,
      organizationId: courseTable.organizationId,
    })
    .from(lessonTable)
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(eq(lessonTable.id, lessonId));
  if (!row) notFound();
  const context = await requireMembership(row.organizationId, options.staff);
  return { ...context, courseId: row.courseId, lessonId };
}

export async function requireSubmissionAccess(
  submissionId: string,
  options: AccessOptions = {},
) {
  const [row] = await database
    .select({
      courseId: lessonTable.courseId,
      labId: labSubmissionTable.labId,
      lessonId: labTable.lessonId,
      organizationId: courseTable.organizationId,
    })
    .from(labSubmissionTable)
    .innerJoin(labTable, eq(labTable.id, labSubmissionTable.labId))
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(eq(labSubmissionTable.id, submissionId));
  if (!row) notFound();
  return {
    ...(await requireMembership(row.organizationId, options.staff)),
    courseId: row.courseId,
    labId: row.labId,
    lessonId: row.lessonId,
    submissionId,
  };
}

export async function requireThreadAccess(threadId: string) {
  const [row] = await database
    .select({
      labId: discussionThreadTable.labId,
      organizationId: courseTable.organizationId,
    })
    .from(discussionThreadTable)
    .innerJoin(labTable, eq(labTable.id, discussionThreadTable.labId))
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(eq(discussionThreadTable.id, threadId));
  if (!row) notFound();
  return {
    ...(await requireMembership(row.organizationId)),
    labId: row.labId,
    threadId,
  };
}
