import { defineRelations } from "drizzle-orm";
import { index, snakeCase, uniqueIndex } from "drizzle-orm/pg-core";

import type {
  ProvisioningLogEvent,
  ValidationResult,
} from "@/lib/terraform/types";

// ==========================================
// Better-Auth Schema
// ==========================================

export const user = snakeCase.table(
  "User",
  ({ boolean, text, timestamp, uuid, varchar }) => ({
    banExpires: timestamp(),
    banned: boolean().default(false),
    banReason: text(),
    createdAt: timestamp().defaultNow().notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    emailVerified: boolean().default(false).notNull(),
    fullName: text().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    image: text(),
    role: text(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
);

export const session = snakeCase.table(
  "Session",
  ({ text, timestamp, uuid }) => ({
    activeOrganizationId: uuid(),
    activeTeamId: text(),
    createdAt: timestamp().defaultNow().notNull(),
    expiresAt: timestamp().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    impersonatedBy: text(),
    ipAddress: text(),
    token: text().notNull().unique(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    userAgent: text(),
    userId: uuid()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  }),
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = snakeCase.table(
  "Account",
  ({ text, timestamp, uuid }) => ({
    accessToken: text(),
    accessTokenExpiresAt: timestamp(),
    accountId: text().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    idToken: text(),
    password: text(),
    providerId: text().notNull(),
    refreshToken: text(),
    refreshTokenExpiresAt: timestamp(),
    scope: text(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    userId: uuid()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  }),
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = snakeCase.table(
  "Verification",
  ({ text, timestamp, uuid }) => ({
    createdAt: timestamp().defaultNow().notNull(),
    expiresAt: timestamp().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    identifier: text().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    value: text().notNull(),
  }),
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const organization = snakeCase.table(
  "Organization",
  ({ integer, text, timestamp, uuid, varchar }) => ({
    createdAt: timestamp().defaultNow().notNull(),
    currentSpend: integer().default(0).notNull(), // in cents
    description: text(),
    id: uuid().primaryKey().defaultRandom(),
    logo: text(),
    maxConcurrentLabs: integer().default(20).notNull(),
    metadata: text(),
    monthlyBudget: integer().default(1000).notNull(),
    name: text().notNull(),
    reservedSpend: integer().default(0).notNull(), // in cents
    slug: varchar({ length: 255 }).unique(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
);

export const member = snakeCase.table(
  "Member",
  ({ text, timestamp, uuid }) => ({
    createdAt: timestamp().defaultNow().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    organizationId: uuid()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    role: text().default("user").notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    userId: uuid()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  }),
  (table) => [
    index("member_organizationId_idx").on(table.organizationId),
    index("member_userId_idx").on(table.userId),
    uniqueIndex("member_user_org_idx").on(table.userId, table.organizationId),
  ],
);

export const invitation = snakeCase.table(
  "Invitation",
  ({ text, timestamp, uuid, varchar }) => ({
    createdAt: timestamp().defaultNow().notNull(),
    email: varchar({ length: 255 }).notNull(),
    expiresAt: timestamp().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    invitedByUserId: uuid().references(() => user.id, { onDelete: "cascade" }),
    inviterId: uuid().references(() => user.id, { onDelete: "cascade" }),
    organizationId: uuid()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    role: text().default("user").notNull(),
    status: text().default("pending").notNull(),
    token: text().unique(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("invite_organizationId_idx").on(table.organizationId),
    index("invite_email_idx").on(table.email),
    index("invite_token_idx").on(table.token),
  ],
);

// ==========================================
// Application Schema
// ==========================================

export const cloudCredential = snakeCase.table(
  "CloudCredential",
  ({ boolean, text, timestamp, uuid }) => ({
    accessKeyId: text(),
    createdAt: timestamp().defaultNow().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    isActive: boolean().default(true).notNull(),
    name: text().notNull(),
    organizationId: uuid()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    provider: text().notNull(), // 'aws' | 'gcp' | 'azure' | 'local'
    region: text().default("us-east-1").notNull(),
    secretKey: text(),
    sessionToken: text(),
    subscriptionId: text(),
    tenantId: text(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("cloudCredential_organizationId_idx").on(table.organizationId),
  ],
);

export const course = snakeCase.table(
  "Course",
  ({ text, timestamp, uuid }) => ({
    code: text(), // e.g. 'CS-401'
    createdAt: timestamp().defaultNow().notNull(),
    description: text(),
    id: uuid().primaryKey().defaultRandom(),
    organizationId: uuid()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    title: text().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [index("course_organizationId_idx").on(table.organizationId)],
);

export const lesson = snakeCase.table(
  "Lesson",
  ({ integer, serial, text, timestamp, uuid }) => ({
    courseId: uuid()
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    createdAt: timestamp().defaultNow().notNull(),
    description: text(),
    id: serial().primaryKey(),
    orderIndex: integer().default(0).notNull(),
    title: text().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [index("lesson_courseId_idx").on(table.courseId)],
);

export const enrollment = snakeCase.table(
  "Enrollment",
  ({ serial, text, timestamp, uuid }) => ({
    courseId: uuid()
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    createdAt: timestamp().defaultNow().notNull(),
    id: serial().primaryKey(),
    memberId: uuid()
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    status: text().default("active").notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("enrollment_courseId_idx").on(table.courseId),
    index("enrollment_memberId_idx").on(table.memberId),
    uniqueIndex("enrollment_course_member_idx").on(
      table.courseId,
      table.memberId,
    ),
  ],
);

/** Metadados do blueprint Terraform; o conteúdo fica no Vercel Blob (privado). */
export const labBlueprint = snakeCase.table(
  "LabBlueprint",
  ({ integer, serial, text, timestamp }) => ({
    blobPathname: text().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    id: serial().primaryKey(),
    sha256: text().notNull(),
    size: integer().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
);

export const lab = snakeCase.table(
  "Lab",
  ({ boolean, integer, serial, text, timestamp, uuid }) => ({
    /** @deprecated Substituído por `blueprintId` (Vercel Blob); mantido até a migração dos dados. */
    blueprint: text(),
    blueprintId: integer().references(() => labBlueprint.id, {
      onDelete: "set null",
    }),
    /** @deprecated Substituído por `LabFile` (Vercel Blob); mantido até a migração dos dados. */
    bootstrap: text(),
    cloudCredentialId: uuid().references(() => cloudCredential.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp().defaultNow().notNull(),
    description: text(),
    difficulty: text().default("standard").notNull(), // 'guided' | 'standard' | 'challenge'
    estimatedHourlyCost: integer().default(25).notNull(), // in cents ($0.25/hr)
    id: serial().primaryKey(),
    isShared: boolean().default(true).notNull(),
    lessonId: integer()
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    orderIndex: integer().default(0).notNull(),
    title: text().notNull(),
    ttlMinutes: integer().default(120).notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [index("lab_lessonId_idx").on(table.lessonId)],
);

/** Arquivo de inicialização de um laboratório. O conteúdo fica no Vercel Blob (privado). */
export const labFile = snakeCase.table(
  "LabFile",
  ({ integer, serial, text, timestamp }) => ({
    blobPathname: text().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    id: serial().primaryKey(),
    kind: text().notNull(), // 'bash' | 'powershell'
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    name: text().notNull(),
    sha256: text().notNull(),
    size: integer().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("labFile_labId_idx").on(table.labId),
    uniqueIndex("labFile_labId_name_key").on(table.labId, table.name),
  ],
);

// ==========================================
// Normalized Lab Content Tables
// ==========================================

export const learningObjective = snakeCase.table(
  "LearningObjective",
  ({ integer, serial, text }) => ({
    description: text().notNull(),
    id: serial().primaryKey(),
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    orderIndex: integer().default(0).notNull(),
  }),
  (table) => [index("learningObjective_labId_idx").on(table.labId)],
);

export const hint = snakeCase.table(
  "Hint",
  ({ integer, serial, text }) => ({
    content: text().notNull(),
    id: serial().primaryKey(),
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    tier: integer().default(1).notNull(), // Tier 1, 2 or 3
    title: text().notNull(),
  }),
  (table) => [index("hint_labId_idx").on(table.labId)],
);

export const assertion = snakeCase.table(
  "Assertion",
  ({ integer, serial, text }) => ({
    command: text().notNull(),
    expect: text(),
    expectedOutput: text(),
    id: serial().primaryKey(),
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    name: text().default("Validation Assertion").notNull(),
    orderIndex: integer().default(0).notNull(),
    points: integer().default(10).notNull(),
  }),
  (table) => [index("assertion_labId_idx").on(table.labId)],
);

// ==========================================
// Normalized Deployments, Submissions & Logs
// ==========================================

export const deployment = snakeCase.table(
  "Deployment",
  ({ integer, jsonb, serial, text, timestamp, uuid }) => ({
    actualCost: integer().default(0).notNull(), // in cents
    costAccumulated: integer().default(0).notNull(), // in cents
    createdAt: timestamp().defaultNow().notNull(),
    destroyedAt: timestamp(),
    enrollmentId: integer().references(() => enrollment.id, {
      onDelete: "set null",
    }),
    estimatedCost: integer().default(0).notNull(), // in cents
    eventsLog: jsonb().$type<ProvisioningLogEvent[]>().default([]).notNull(),
    expiresAt: timestamp().notNull(),
    id: serial().primaryKey(),
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    memberId: uuid().references(() => member.id, { onDelete: "set null" }),
    organizationId: uuid()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    reservedCost: integer().default(0).notNull(), // in cents
    startedAt: timestamp().defaultNow().notNull(),
    status: text().default("pending").notNull(),
    stoppedAt: timestamp(),
    tfState: text(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("deployment_organizationId_idx").on(table.organizationId),
    index("deployment_labId_idx").on(table.labId),
    index("deployment_memberId_idx").on(table.memberId),
  ],
);

export const deploymentCostEntry = snakeCase.table(
  "DeploymentCostEntry",
  ({ integer, jsonb, serial, text, timestamp, uuid }) => ({
    amountCents: integer().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    deploymentId: integer()
      .notNull()
      .references(() => deployment.id, { onDelete: "cascade" }),
    id: serial().primaryKey(),
    kind: text().notNull(), // reservation | release | usage | adjustment
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    metadata: jsonb().$type<Record<string, unknown>>(),
    occurredAt: timestamp().defaultNow().notNull(),
    organizationId: uuid()
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
  }),
  (table) => [
    index("deploymentCostEntry_deploymentId_idx").on(table.deploymentId),
    index("deploymentCostEntry_organizationId_idx").on(table.organizationId),
    index("deploymentCostEntry_labId_idx").on(table.labId),
  ],
);

export const deploymentOutput = snakeCase.table(
  "DeploymentOutput",
  ({ boolean, integer, jsonb, text, timestamp }) => ({
    createdAt: timestamp().defaultNow().notNull(),
    deploymentId: integer()
      .notNull()
      .references(() => deployment.id, { onDelete: "cascade" }),
    description: text(),
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    key: text().notNull(),
    sensitive: boolean().default(false).notNull(),
    type: text().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    value: jsonb().$type<unknown>().notNull(),
  }),
  (table) => [
    index("deploymentOutput_deploymentId_idx").on(table.deploymentId),
    uniqueIndex("deploymentOutput_deployment_key_idx").on(
      table.deploymentId,
      table.key,
    ),
  ],
);

export const deploymentLog = snakeCase.table(
  "DeploymentLogs",
  ({ integer, serial, text, timestamp }) => ({
    deploymentId: integer()
      .notNull()
      .references(() => deployment.id, { onDelete: "cascade" }),
    id: serial().primaryKey(),
    message: text().notNull(),
    phase: text().notNull(), // 'plan' | 'apply' | 'destroy'
    status: text().notNull(), // 'info' | 'warning' | 'error' | 'success'
    timestamp: timestamp().defaultNow().notNull(),
  }),
  (table) => [index("deploymentLog_deploymentId_idx").on(table.deploymentId)],
);

export const labSubmission = snakeCase.table(
  "LabSubmission",
  ({ integer, jsonb, text, timestamp, uuid }) => ({
    createdAt: timestamp().defaultNow().notNull(),
    deploymentId: integer().references(() => deployment.id, {
      onDelete: "set null",
    }),
    enrollmentId: integer().references(() => enrollment.id, {
      onDelete: "cascade",
    }),
    feedbackNotes: text(),
    hintsViewed: jsonb().$type<number[]>().default([]).notNull(),
    id: uuid().primaryKey().defaultRandom(),
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    memberId: uuid()
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    reflectionNotes: text(),
    score: integer().default(0).notNull(), // 0 to 100
    status: text().default("in_progress").notNull(),
    submittedAt: timestamp(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    validationResults: jsonb()
      .$type<ValidationResult[]>()
      .default([])
      .notNull(),
  }),
  (table) => [
    index("submission_labId_idx").on(table.labId),
    index("submission_memberId_idx").on(table.memberId),
  ],
);

export const evaluation = snakeCase.table(
  "Evaluation",
  ({ boolean, integer, serial, text, timestamp, uuid }) => ({
    assertionId: integer()
      .notNull()
      .references(() => assertion.id, { onDelete: "cascade" }),
    executedAt: timestamp().defaultNow().notNull(),
    id: serial().primaryKey(),
    output: text(),
    passed: boolean().notNull(),
    pointsAwarded: integer().default(0).notNull(),
    submissionId: uuid()
      .notNull()
      .references(() => labSubmission.id, { onDelete: "cascade" }),
  }),
  (table) => [
    index("evaluation_submissionId_idx").on(table.submissionId),
    index("evaluation_assertionId_idx").on(table.assertionId),
    uniqueIndex("evaluation_sub_assert_idx").on(
      table.submissionId,
      table.assertionId,
    ),
  ],
);

export const hintView = snakeCase.table(
  "HintView",
  ({ integer, serial, timestamp }) => ({
    enrollmentId: integer()
      .notNull()
      .references(() => enrollment.id, { onDelete: "cascade" }),
    hintId: integer()
      .notNull()
      .references(() => hint.id, { onDelete: "cascade" }),
    id: serial().primaryKey(),
    viewedAt: timestamp().defaultNow().notNull(),
  }),
  (table) => [
    index("hintView_enrollmentId_idx").on(table.enrollmentId),
    uniqueIndex("submissionHintView_sub_hint_idx").on(
      table.enrollmentId,
      table.hintId,
    ),
  ],
);

export const discussionThread = snakeCase.table(
  "DiscussionThread",
  ({ integer, text, timestamp, uuid }) => ({
    content: text().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    labId: integer()
      .notNull()
      .references(() => lab.id, { onDelete: "cascade" }),
    memberId: uuid()
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    title: text().notNull(),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("discussionThread_labId_idx").on(table.labId),
    index("discussionThread_memberId_idx").on(table.memberId),
  ],
);

export const discussionComment = snakeCase.table(
  "DiscussionComment",
  ({ text, timestamp, uuid }) => ({
    content: text().notNull(),
    createdAt: timestamp().defaultNow().notNull(),
    id: uuid().primaryKey().defaultRandom(),
    memberId: uuid()
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    threadId: uuid()
      .notNull()
      .references(() => discussionThread.id, { onDelete: "cascade" }),
    updatedAt: timestamp()
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  }),
  (table) => [
    index("discussionComment_threadId_idx").on(table.threadId),
    index("discussionComment_memberId_idx").on(table.memberId),
  ],
);

export const relations = defineRelations(
  {
    account,
    assertion,
    cloudCredential,
    course,
    deployment,
    deploymentCostEntry,
    deploymentLog,
    deploymentOutput,
    discussionComment,
    discussionThread,
    enrollment,
    evaluation,
    hint,
    hintView,
    invitation,
    lab,
    learningObjective,
    lesson,
    member,
    organization,
    session,
    submission: labSubmission,
    user,
  },
  (relation) => ({
    account: {
      user: relation.one.user({
        from: relation.account.userId,
        to: relation.user.id,
      }),
    },
    assertion: {
      evaluations: relation.many.evaluation({
        from: relation.assertion.id,
        to: relation.evaluation.assertionId,
      }),
      lab: relation.one.lab({
        from: relation.assertion.labId,
        to: relation.lab.id,
      }),
    },
    cloudCredential: {
      organization: relation.one.organization({
        from: relation.cloudCredential.organizationId,
        to: relation.organization.id,
      }),
    },
    course: {
      enrollments: relation.many.enrollment({
        from: relation.course.id,
        to: relation.enrollment.courseId,
      }),
      lessons: relation.many.lesson({
        from: relation.course.id,
        to: relation.lesson.courseId,
      }),
      organization: relation.one.organization({
        from: relation.course.organizationId,
        to: relation.organization.id,
      }),
    },
    deployment: {
      costEntries: relation.many.deploymentCostEntry({
        from: relation.deployment.id,
        to: relation.deploymentCostEntry.deploymentId,
      }),
      lab: relation.one.lab({
        from: relation.deployment.labId,
        to: relation.lab.id,
      }),
      logs: relation.many.deploymentLog({
        from: relation.deployment.id,
        to: relation.deploymentLog.deploymentId,
      }),
      member: relation.one.member({
        from: relation.deployment.memberId,
        to: relation.member.id,
      }),
      organization: relation.one.organization({
        from: relation.deployment.organizationId,
        to: relation.organization.id,
      }),
      outputs: relation.many.deploymentOutput({
        from: relation.deployment.id,
        to: relation.deploymentOutput.deploymentId,
      }),
    },
    deploymentCostEntry: {
      deployment: relation.one.deployment({
        from: relation.deploymentCostEntry.deploymentId,
        to: relation.deployment.id,
      }),
      lab: relation.one.lab({
        from: relation.deploymentCostEntry.labId,
        to: relation.lab.id,
      }),
      organization: relation.one.organization({
        from: relation.deploymentCostEntry.organizationId,
        to: relation.organization.id,
      }),
    },
    deploymentLog: {
      deployment: relation.one.deployment({
        from: relation.deploymentLog.deploymentId,
        to: relation.deployment.id,
      }),
    },
    deploymentOutput: {
      deployment: relation.one.deployment({
        from: relation.deploymentOutput.deploymentId,
        to: relation.deployment.id,
      }),
    },
    discussionComment: {
      author: relation.one.member({
        from: relation.discussionComment.memberId,
        to: relation.member.id,
      }),
      thread: relation.one.discussionThread({
        from: relation.discussionComment.threadId,
        to: relation.discussionThread.id,
      }),
    },
    discussionThread: {
      author: relation.one.member({
        from: relation.discussionThread.memberId,
        to: relation.member.id,
      }),
      comments: relation.many.discussionComment({
        from: relation.discussionThread.id,
        to: relation.discussionComment.threadId,
      }),
      lab: relation.one.lab({
        from: relation.discussionThread.labId,
        to: relation.lab.id,
      }),
    },
    enrollment: {
      course: relation.one.course({
        from: relation.enrollment.courseId,
        to: relation.course.id,
      }),
      member: relation.one.member({
        from: relation.enrollment.memberId,
        to: relation.member.id,
      }),
    },
    evaluation: {
      assertion: relation.one.assertion({
        from: relation.evaluation.assertionId,
        to: relation.assertion.id,
      }),
      submission: relation.one.submission({
        from: relation.evaluation.submissionId,
        to: relation.submission.id,
      }),
    },
    hint: {
      lab: relation.one.lab({
        from: relation.hint.labId,
        to: relation.lab.id,
      }),
      views: relation.many.hintView({
        from: relation.hint.id,
        to: relation.hintView.hintId,
      }),
    },
    hintView: {
      enrollment: relation.one.enrollment({
        from: relation.hintView.enrollmentId,
        to: relation.enrollment.id,
      }),
      hint: relation.one.hint({
        from: relation.hintView.hintId,
        to: relation.hint.id,
      }),
    },
    invitation: {
      inviter: relation.one.user({
        from: relation.invitation.inviterId,
        to: relation.user.id,
      }),
      organization: relation.one.organization({
        from: relation.invitation.organizationId,
        to: relation.organization.id,
      }),
    },
    lab: {
      assertions: relation.many.assertion({
        from: relation.lab.id,
        to: relation.assertion.labId,
      }),
      deployments: relation.many.deployment({
        from: relation.lab.id,
        to: relation.deployment.labId,
      }),
      discussions: relation.many.discussionThread({
        from: relation.lab.id,
        to: relation.discussionThread.labId,
      }),
      hints: relation.many.hint({
        from: relation.lab.id,
        to: relation.hint.labId,
      }),
      lesson: relation.one.lesson({
        from: relation.lab.lessonId,
        to: relation.lesson.id,
      }),
      objectives: relation.many.learningObjective({
        from: relation.lab.id,
        to: relation.learningObjective.labId,
      }),
      submissions: relation.many.submission({
        from: relation.lab.id,
        to: relation.submission.labId,
      }),
    },
    learningObjective: {
      lab: relation.one.lab({
        from: relation.learningObjective.labId,
        to: relation.lab.id,
      }),
    },
    lesson: {
      course: relation.one.course({
        from: relation.lesson.courseId,
        to: relation.course.id,
      }),
      labs: relation.many.lab({
        from: relation.lesson.id,
        to: relation.lab.lessonId,
      }),
    },
    member: {
      comments: relation.many.discussionComment({
        from: relation.member.id,
        to: relation.discussionComment.memberId,
      }),
      deployments: relation.many.deployment({
        from: relation.member.id,
        to: relation.deployment.memberId,
      }),
      enrollments: relation.many.enrollment({
        from: relation.member.id,
        to: relation.enrollment.memberId,
      }),
      organization: relation.one.organization({
        from: relation.member.organizationId,
        to: relation.organization.id,
      }),
      submissions: relation.many.submission({
        from: relation.member.id,
        to: relation.submission.memberId,
      }),
      threads: relation.many.discussionThread({
        from: relation.member.id,
        to: relation.discussionThread.memberId,
      }),
      user: relation.one.user({
        from: relation.member.userId,
        to: relation.user.id,
      }),
    },
    organization: {
      courses: relation.many.course({
        from: relation.organization.id,
        to: relation.course.organizationId,
      }),
      credentials: relation.many.cloudCredential({
        from: relation.organization.id,
        to: relation.cloudCredential.organizationId,
      }),
      deployments: relation.many.deployment({
        from: relation.organization.id,
        to: relation.deployment.organizationId,
      }),
      invitations: relation.many.invitation({
        from: relation.organization.id,
        to: relation.invitation.organizationId,
      }),
      members: relation.many.member({
        from: relation.organization.id,
        to: relation.member.organizationId,
      }),
    },
    session: {
      user: relation.one.user({
        from: relation.session.userId,
        to: relation.user.id,
      }),
    },
    submission: {
      deployment: relation.one.deployment({
        from: relation.submission.deploymentId,
        to: relation.deployment.id,
      }),
      evaluations: relation.many.evaluation({
        from: relation.submission.id,
        to: relation.evaluation.submissionId,
      }),
      lab: relation.one.lab({
        from: relation.submission.labId,
        to: relation.lab.id,
      }),
      member: relation.one.member({
        from: relation.submission.memberId,
        to: relation.member.id,
      }),
    },
    user: {
      accounts: relation.many.account({
        from: relation.user.id,
        to: relation.account.userId,
      }),
      members: relation.many.member({
        from: relation.user.id,
        to: relation.member.userId,
      }),
      sessions: relation.many.session({
        from: relation.user.id,
        to: relation.session.userId,
      }),
    },
  }),
);

export type {
  LearningObjective,
  ProgressiveHint,
  ProvisioningLogEvent,
  ValidationAssertion,
  ValidationResult,
} from "@/lib/terraform/types";
