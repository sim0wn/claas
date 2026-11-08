"use server";

import { and, eq } from "drizzle-orm";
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
  labSubmission as labSubmissionTable,
  lab as labTable,
  lesson as lessonTable,
  member as memberTable,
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
  outputs?: {
    endpoint_url?: string;
    instance_id?: string;
    ip_address?: string;
    ssh_command?: string;
  };
  status?: string;
  success: boolean;
};

export type LabActionState = {
  errors?: Record<string, string[]>;
  labId?: number;
  success?: boolean;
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

  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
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
  formData: FormData,
) {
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
        reflectionNotes,
        status: "submitted",
        submittedAt: new Date(),
      })
      .where(eq(labSubmissionTable.id, existing[0].id));
  } else {
    await database.insert(labSubmissionTable).values({
      hintsViewed: [],
      labId,
      memberId: currentMember.id,
      reflectionNotes,
      status: "submitted",
      submittedAt: new Date(),
      validationResults: [],
    });
  }

  return { success: true };
}
