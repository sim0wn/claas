"use server";

import { and, desc, eq, exists, isNull, notExists, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { evaluateAssertions } from "@/lib/terraform/runner";
import {
  assertion as assertionTable,
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  deployment as deploymentTable,
  hint as hintTable,
  labSubmission as labSubmissionTable,
  lab as labTable,
  lesson as lessonTable,
  member as memberTable,
  learningObjective as objectiveTable,
} from "@/schema";
import { gradeSubmissionValidation, submitLabValidation } from "@/validations";

export type DeployLabParams = {
  courseId: string;
  labId: number;
  lessonId: number;
  organizationId: string;
};

export type DeployLabResult = {
  deploymentId?: number;
  error?: string;
  message?: string;
  status?: string;
  success: boolean;
};

export type LabActionState = {
  errors?: Record<string, string[]>;
  labId?: number;
  success?: boolean;
};

export type LabContentActionState = {
  errors?: Record<string, string[]>;
  success: boolean;
};

export type SubmitLabState = {
  error?: string;
  errors?: Record<string, string[]>;
  success: boolean;
};

export async function createLabAction(
  _previousState: LabActionState,
  formData: FormData,
): Promise<LabActionState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({ headers });

  if (
    role !== "owner" &&
    role !== "admin" &&
    session.user.role !== "admin"
  ) {
    forbidden();
  }

  const createLabValidation = z.object({
    blueprint: z.string().optional(),
    bootstrap: z.string().optional(),
    cloudCredentialId: z.uuid("Selecione uma credencial de nuvem."),
    courseId: z.uuid("Curso inválido."),
    description: z.string().optional(),
    difficulty: z.enum(["guided", "standard", "challenge"]).default("standard"),
    estimatedHourlyCost: z.coerce
      .number()
      .min(0, "Hourly cost must be positive.")
      .default(25),
    isShared: z.coerce.boolean().default(true),
    labId: z.coerce.number().optional(),
    lessonId: z.coerce.number(),
    title: z.string().min(2, "Lab title must be at least 2 characters."),
    ttlMinutes: z.coerce
      .number()
      .min(5, "TTL must be at least 5 minutes.")
      .default(120),
  });

  const parsed = createLabValidation.safeParse({
    blueprint: formData.get("blueprint"),
    bootstrap: formData.get("bootstrap"),
    cloudCredentialId: formData.get("cloudCredentialId"),
    courseId: formData.get("courseId"),
    description: formData.get("description"),
    difficulty: formData.get("difficulty") || "standard",
    estimatedHourlyCost: formData.get("estimatedHourlyCost") || 25,
    isShared: formData.get("isShared") === "true",
    labId: formData.get("labId"),
    lessonId: formData.get("lessonId"),
    title: formData.get("title"),
    ttlMinutes: formData.get("ttlMinutes") || 120,
  });
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const {
    blueprint,
    bootstrap,
    cloudCredentialId,
    courseId,
    description,
    difficulty,
    estimatedHourlyCost,
    isShared,
    labId,
    lessonId,
    title,
    ttlMinutes,
  } = parsed.data;

  const [lessonRecord] = await database
    .select({ courseId: lessonTable.courseId, id: lessonTable.id })
    .from(lessonTable)
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(lessonTable.id, lessonId),
        eq(lessonTable.courseId, courseId),
        eq(courseTable.organizationId, organization.id),
      ),
    );

  if (!lessonRecord) {
    return {
      errors: { form: ["Lição não encontrada nesta organização."] },
      success: false,
    };
  }

  const [credential] = await database
    .select({ id: cloudCredentialTable.id })
    .from(cloudCredentialTable)
    .where(
      and(
        eq(cloudCredentialTable.id, cloudCredentialId),
        eq(cloudCredentialTable.organizationId, organization.id),
        eq(cloudCredentialTable.isActive, true),
      ),
    );

  if (!credential) {
    return {
      errors: {
        cloudCredentialId: [
          "A credencial selecionada não pertence à organização ou está inativa.",
        ],
      },
      success: false,
    };
  }

  if (labId) {
    const [existingLab] = await database
      .select({ id: labTable.id })
      .from(labTable)
      .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
      .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
      .where(
        and(
          eq(labTable.id, labId),
          eq(lessonTable.id, lessonId),
          eq(courseTable.id, courseId),
          eq(courseTable.organizationId, organization.id),
        ),
      );
    if (!existingLab) {
      return { errors: { form: ["Laboratório não encontrado."] }, success: false };
    }
    const [updatedLab] = await database
      .update(labTable)
      .set({
        blueprint,
        bootstrap,
        cloudCredentialId,
        description,

        difficulty,
        estimatedHourlyCost,
        isShared,
        title,
        ttlMinutes,
        updatedAt: new Date(),
      })
      .where(and(eq(labTable.id, labId), eq(labTable.lessonId, lessonId)))
      .returning();

    if (!updatedLab) {
      return {
        errors: { form: ["Laboratório não encontrado."] },
        success: false,
      };
    }

    return {
      labId: updatedLab.id,
      success: true,
    };
  }

  const [newLab] = await database
    .insert(labTable)
    .values({
      blueprint,
      bootstrap,
      cloudCredentialId,
      description,
      difficulty,
      estimatedHourlyCost,
      isShared,
      lessonId,
      title,
      ttlMinutes,
    })
    .returning();

  return {
    labId: newLab.id,
    success: true,
  };
}

export async function deleteLabAction(
  labIdInput: number,
  courseIdInput: string,
  lessonIdInput: number,
): Promise<{ error?: string; success: boolean }> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (
    role !== "owner" &&
    role !== "admin" &&
    session.user.role !== "admin"
  ) {
    forbidden();
  }

  const parsed = z
    .object({
      courseId: z.uuid(),
      labId: z.number().int().positive(),
      lessonId: z.number().int().positive(),
    })
    .safeParse({
      courseId: courseIdInput,
      labId: labIdInput,
      lessonId: lessonIdInput,
    });

  if (!parsed.success) {
    return { error: "Dados do laboratório inválidos.", success: false };
  }

  const { courseId, labId, lessonId } = parsed.data;
  const [authorizedLab] = await database
    .select({ id: labTable.id })
    .from(labTable)
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(labTable.id, labId),
        eq(lessonTable.id, lessonId),
        eq(courseTable.id, courseId),
        eq(courseTable.organizationId, organization.id),
      ),
    )
    .limit(1);

  if (!authorizedLab) {
    return {
      error: "Laboratório não encontrado neste módulo ou instituição.",
      success: false,
    };
  }

  const [deletedLab] = await database
    .delete(labTable)
    .where(
      and(
        eq(labTable.id, labId),
        eq(labTable.lessonId, lessonId),
        exists(
          database
            .select({ id: lessonTable.id })
            .from(lessonTable)
            .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
            .where(
              and(
                eq(lessonTable.id, labTable.lessonId),
                eq(lessonTable.id, lessonId),
                eq(courseTable.id, courseId),
                eq(courseTable.organizationId, organization.id),
              ),
            ),
        ),
        notExists(
          database
            .select({ id: deploymentTable.id })
            .from(deploymentTable)
            .where(eq(deploymentTable.labId, labTable.id)),
        ),
        notExists(
          database
            .select({ id: labSubmissionTable.id })
            .from(labSubmissionTable)
            .where(eq(labSubmissionTable.labId, labTable.id)),
        ),
      ),
    )
    .returning();

  if (!deletedLab) {
    const [deployment, submission] = await Promise.all([
      database
        .select({ id: deploymentTable.id })
        .from(deploymentTable)
        .where(eq(deploymentTable.labId, labId))
        .limit(1),
      database
        .select({ id: labSubmissionTable.id })
        .from(labSubmissionTable)
        .where(eq(labSubmissionTable.labId, labId))
        .limit(1),
    ]);

    if (deployment.length > 0 || submission.length > 0) {
      return {
        error:
          "Não é possível excluir um laboratório com histórico de implantações ou entregas.",
        success: false,
      };
    }

    return {
      error: "Não foi possível excluir o laboratório. Tente novamente.",
      success: false,
    };
  }

  revalidatePath(`/organizations/courses/${courseId}`);
  revalidatePath(`/organizations/courses/${courseId}/lessons/${lessonId}`);
  revalidatePath(
    `/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}`,
  );
  return { success: true };
}

export async function gradeSubmissionAction(
  submissionIdInput: string,
  organizationId: string,
  formData: FormData,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const rawData = {
    feedbackNotes: formData.get("feedbackNotes") || undefined,
    score: formData.get("score"),
    submissionId: submissionIdInput,
  };

  const parsed = gradeSubmissionValidation.safeParse(rawData);
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { feedbackNotes, score, submissionId } = parsed.data;

  await database
    .update(labSubmissionTable)
    .set({
      feedbackNotes,
      score,
      status: score >= 70 ? "passed" : "failed",
    })
    .where(eq(labSubmissionTable.id, submissionId));

  return { success: true };
}

export async function revealHintAction(
  labId: number,
  tier: number,
  organizationId: string,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const currentMembers = await database
    .select()
    .from(memberTable)
    .where(
      and(
        eq(memberTable.userId, session.user.id),
        eq(memberTable.organizationId, organizationId),
      ),
    );

  const currentMember = currentMembers[0];

  if (!currentMember) {
    return { error: "Membro não encontrado.", success: false };
  }

  const existing = await database
    .select()
    .from(labSubmissionTable)
    .where(
      and(
        eq(labSubmissionTable.labId, labId),
        eq(labSubmissionTable.memberId, currentMember.id),
      ),
    );

  if (existing.length > 0) {
    const currentHints = existing[0].hintsViewed || [];
    if (!currentHints.includes(tier)) {
      await database
        .update(labSubmissionTable)
        .set({ hintsViewed: [...currentHints, tier] })
        .where(eq(labSubmissionTable.id, existing[0].id));
    }
  } else {
    await database.insert(labSubmissionTable).values({
      hintsViewed: [tier],
      labId,
      memberId: currentMember.id,
      status: "in_progress",
      validationResults: [],
    });
  }

  return { success: true };
}

export async function runLabValidationAction(
  deploymentId: number,
  labId: number,
  organizationId: string,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const currentMembers = await database
    .select()
    .from(memberTable)
    .where(
      and(
        eq(memberTable.userId, session.user.id),
        eq(memberTable.organizationId, organizationId),
      ),
    );

  const currentMember = currentMembers[0];

  if (!currentMember) {
    return { error: "Membro não encontrado.", success: false };
  }

  const labRecords = await database
    .select()
    .from(labTable)
    .where(eq(labTable.id, labId));

  if (labRecords.length === 0) {
    return { error: "Laboratório não encontrado.", success: false };
  }

  const assertions = await database
    .select()
    .from(assertionTable)
    .where(eq(assertionTable.labId, labId));
  const summary = evaluateAssertions(
    assertions.map((assertion) => ({
      command: assertion.command,
      expectedOutput: assertion.expectedOutput ?? undefined,
      id: assertion.id,
      name: assertion.name,
      points: assertion.points,
    })),
  );

  const existingSubmissions = await database
    .select()
    .from(labSubmissionTable)
    .where(
      and(
        eq(labSubmissionTable.labId, labId),
        eq(labSubmissionTable.memberId, currentMember.id),
      ),
    );

  if (existingSubmissions.length > 0) {
    await database
      .update(labSubmissionTable)
      .set({
        deploymentId,
        score: summary.totalScore,
        status: summary.totalScore >= 70 ? "passed" : "in_progress",
        validationResults: summary.results,
      })
      .where(eq(labSubmissionTable.id, existingSubmissions[0].id));
  } else {
    await database.insert(labSubmissionTable).values({
      deploymentId,
      hintsViewed: [],
      labId,
      memberId: currentMember.id,
      score: summary.totalScore,
      status: summary.totalScore >= 70 ? "passed" : "in_progress",
      validationResults: summary.results,
    });
  }

  return {
    maxScore: summary.maxScore,
    passedCount: summary.passedCount,
    results: summary.results,
    score: summary.totalScore,
    success: true,
    totalCount: summary.totalCount,
  };
}

export async function submitLabAction(
  labIdInput: number,
  organizationId: string,
  _previousState: SubmitLabState,
  formData: FormData,
) : Promise<SubmitLabState> {
  const rawData = {
    labId: labIdInput,
    reflectionNotes: formData.get("reflectionNotes"),
  };

  const parsed = submitLabValidation.safeParse(rawData);
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { labId, reflectionNotes } = parsed.data;
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const currentMembers = await database
    .select()
    .from(memberTable)
    .where(
      and(
        eq(memberTable.userId, session.user.id),
        eq(memberTable.organizationId, organizationId),
      ),
    );

  const currentMember = currentMembers[0];

  if (!currentMember) {
    return { error: "Membro não encontrado.", success: false };
  }

  const [activeDeployment] = await database
    .select({
      deploymentId: deploymentTable.id,
      deploymentStatus: deploymentTable.status,
    })
    .from(deploymentTable)
    .innerJoin(labTable, eq(labTable.id, deploymentTable.labId))
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(deploymentTable.labId, labId),
        eq(deploymentTable.organizationId, organizationId),
        eq(deploymentTable.status, "running"),
        eq(courseTable.organizationId, organizationId),
        or(
          eq(deploymentTable.memberId, currentMember.id),
          isNull(deploymentTable.memberId),
        ),
      ),
    )
    .orderBy(desc(deploymentTable.updatedAt))
    .limit(1);

  if (!activeDeployment) {
    return {
      error: "Inicie uma instância em execução antes de enviar o laboratório.",
      success: false,
    };
  }

  const assertions = await database
    .select()
    .from(assertionTable)
    .where(eq(assertionTable.labId, labId));
  const summary = evaluateAssertions(
    assertions.map((assertion) => ({
      command: assertion.command,
      expectedOutput: assertion.expectedOutput ?? undefined,
      id: assertion.id,
      name: assertion.name,
      points: assertion.points,
    })),
  );

  const existing = await database
    .select()
    .from(labSubmissionTable)
    .where(
      and(
        eq(labSubmissionTable.labId, labId),
        eq(labSubmissionTable.memberId, currentMember.id),
      ),
    );

  if (existing.length > 0) {
    await database
      .update(labSubmissionTable)
      .set({
        deploymentId: activeDeployment.deploymentId,
        reflectionNotes,
        score: summary.totalScore,
        status: "submitted",
        submittedAt: new Date(),
        validationResults: summary.results,
      })
      .where(eq(labSubmissionTable.id, existing[0].id));
  } else {
    await database.insert(labSubmissionTable).values({
      deploymentId: activeDeployment.deploymentId,
      hintsViewed: [],
      labId,
      memberId: currentMember.id,
      reflectionNotes,
      score: summary.totalScore,
      status: "submitted",
      submittedAt: new Date(),
      validationResults: summary.results,
    });
  }

  return { success: true };
}

const labContentContext = z.object({
  courseId: z.uuid("Curso inválido."),
  labId: z.coerce.number().int().positive("Laboratório inválido."),
  lessonId: z.coerce.number().int().positive("Lição inválida."),
});

export async function deleteAssertionAction(
  formData: FormData,
): Promise<void> {
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  const authorized = await authorizeLabContent(formData, id);
  if (!authorized.lab) return;
  const deleted = await database
    .delete(assertionTable)
    .where(and(eq(assertionTable.id, id), eq(assertionTable.labId, authorized.lab.id)))
    .returning();
  if (!deleted.length) return;
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}/assertions`);
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}`);
}

export async function deleteHintAction(
  formData: FormData,
): Promise<void> {
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  const authorized = await authorizeLabContent(formData, id);
  if (!authorized.lab) return;
  const deleted = await database
    .delete(hintTable)
    .where(and(eq(hintTable.id, id), eq(hintTable.labId, authorized.lab.id)))
    .returning();
  if (!deleted.length) return;
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}/hints`);
}

export async function deleteLearningObjectiveAction(
  formData: FormData,
): Promise<void> {
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  const authorized = await authorizeLabContent(formData, id);
  if (!authorized.lab) return;
  await database
    .delete(objectiveTable)
    .where(
      and(
        eq(objectiveTable.id, id),
        eq(objectiveTable.labId, authorized.lab.id),
      ),
    );
  revalidatePath(
    `/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}`,
  );
}

export async function saveAssertionAction(
  _previousState: LabContentActionState,
  formData: FormData,
): Promise<LabContentActionState> {
  const itemId = formData.get("id");
  const parsed = z
    .object({
      command: z.string().trim().min(1, "O comando é obrigatório."),
      expect: z.string().optional(),
      expectedOutput: z.string().optional(),
      id: z.coerce.number().int().positive().optional(),
      name: z.string().trim().min(1, "O nome é obrigatório."),
      points: z.coerce.number().int().min(0).max(100),
    })
    .safeParse({
      command: formData.get("command"),
      expect: formData.get("expect") || undefined,
      expectedOutput: formData.get("expectedOutput") || undefined,
      id: itemId || undefined,
      name: formData.get("name"),
      points: formData.get("points"),
    });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, success: false };
  }
  const authorized = await authorizeLabContent(formData, parsed.data.id);
  if (!authorized.lab) return contentError("Laboratório não encontrado.");
  const values = {
    command: parsed.data.command,
    expect: parsed.data.expect || null,
    expectedOutput: parsed.data.expectedOutput || null,
    labId: authorized.lab.id,
    name: parsed.data.name,
    points: parsed.data.points,
  };
  if (parsed.data.id) {
    const [updated] = await database
      .update(assertionTable)
      .set(values)
      .where(and(eq(assertionTable.id, parsed.data.id), eq(assertionTable.labId, authorized.lab.id)))
      .returning();
    if (!updated) return contentError("Teste não encontrado neste laboratório.");
  } else {
    await database.insert(assertionTable).values(values);
  }
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}/assertions`);
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}`);
  return { success: true };
}

export async function saveHintAction(
  _previousState: LabContentActionState,
  formData: FormData,
): Promise<LabContentActionState> {
  const itemId = formData.get("id");
  const parsed = z
    .object({
      content: z.string().trim().min(1, "O conteúdo da dica é obrigatório."),
      id: z.coerce.number().int().positive().optional(),
      tier: z.coerce.number().int().min(1).max(3),
      title: z.string().trim().min(1, "O título da dica é obrigatório."),
    })
    .safeParse({
      content: formData.get("content"),
      id: itemId || undefined,
      tier: formData.get("tier"),
      title: formData.get("title"),
    });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, success: false };
  }
  const authorized = await authorizeLabContent(formData, parsed.data.id);
  if (!authorized.lab) return contentError("Laboratório não encontrado.");
  if (parsed.data.id) {
    const [updated] = await database
      .update(hintTable)
      .set({
        content: parsed.data.content,
        tier: parsed.data.tier,
        title: parsed.data.title,
      })
      .where(and(eq(hintTable.id, parsed.data.id), eq(hintTable.labId, authorized.lab.id)))
      .returning();
    if (!updated) return contentError("Dica não encontrada neste laboratório.");
  } else {
    await database.insert(hintTable).values({
      content: parsed.data.content,
      labId: authorized.lab.id,
      tier: parsed.data.tier,
      title: parsed.data.title,
    });
  }
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}/hints`);
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}`);
  return { success: true };
}

export async function saveLearningObjectiveAction(
  _previousState: LabContentActionState,
  formData: FormData,
): Promise<LabContentActionState> {
  const parsed = z
    .object({
      description: z.string().trim().min(1, "A descrição é obrigatória."),
      id: z.coerce.number().int().positive().optional(),
      orderIndex: z.coerce.number().int().min(0).default(0),
    })
    .safeParse({
      description: formData.get("description"),
      id: formData.get("id") || undefined,
      orderIndex: formData.get("orderIndex") || 0,
    });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, success: false };
  }
  const authorized = await authorizeLabContent(formData);
  if (!authorized.lab) return contentError("Laboratório não encontrado.");
  if (parsed.data.id) {
    const [updated] = await database
      .update(objectiveTable)
      .set({
        description: parsed.data.description,
        orderIndex: parsed.data.orderIndex,
      })
      .where(
        and(
          eq(objectiveTable.id, parsed.data.id),
          eq(objectiveTable.labId, authorized.lab.id),
        ),
      )
      .returning();
    if (!updated) return contentError("Objetivo não encontrado neste laboratório.");
  } else {
    await database.insert(objectiveTable).values({
      description: parsed.data.description,
      labId: authorized.lab.id,
      orderIndex: parsed.data.orderIndex,
    });
  }
  revalidatePath(`/organizations/courses/${authorized.context.courseId}/lessons/${authorized.context.lessonId}/labs/${authorized.lab.id}`);
  return { success: true };
}

async function authorizeLabContent(
  formData: FormData,
  itemId?: number,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();
  const organization = await auth.api.getOrganization({ headers });
  if (!organization) unauthorized();
  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (
    role !== "owner" &&
    role !== "admin" &&
    session.user.role !== "admin"
  ) {
    forbidden();
  }

  const context = labContentContext.parse({
    courseId: formData.get("courseId"),
    labId: formData.get("labId"),
    lessonId: formData.get("lessonId"),
  });
  const [lab] = await database
    .select({ id: labTable.id })
    .from(labTable)
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(labTable.id, context.labId),
        eq(lessonTable.id, context.lessonId),
        eq(courseTable.id, context.courseId),
        eq(courseTable.organizationId, organization.id),
      ),
    );
  if (!lab || (itemId !== undefined && itemId <= 0)) {
    return { context, lab: null };
  }
  return { context, lab };
}

function contentError(message: string): LabContentActionState {
  return { errors: { form: [message] }, success: false };
}
