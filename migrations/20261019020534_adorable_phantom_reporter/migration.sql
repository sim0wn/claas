CREATE TABLE "Account" (
	"access_token" text,
	"access_token_expires_at" timestamp,
	"account_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"id_token" text,
	"password" text,
	"provider_id" text NOT NULL,
	"refresh_token" text,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Assertion" (
	"command" text NOT NULL,
	"expect" text,
	"expected_output" text,
	"id" serial PRIMARY KEY,
	"lab_id" integer NOT NULL,
	"name" text DEFAULT 'Validation Assertion' NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"points" integer DEFAULT 10 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CloudCredential" (
	"access_key_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"is_active" boolean DEFAULT true NOT NULL,
	"name" text NOT NULL,
	"organization_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"region" text DEFAULT 'us-east-1' NOT NULL,
	"secret_key" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Course" (
	"code" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"description" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"title" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Deployment" (
	"cost_accumulated" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"destroyed_at" timestamp,
	"endpoint_url" text,
	"enrollment_id" integer,
	"events_log" jsonb DEFAULT '[]' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"id" serial PRIMARY KEY,
	"ip_address" text,
	"lab_id" integer NOT NULL,
	"member_id" uuid,
	"organization_id" uuid NOT NULL,
	"ssh_command" text,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"stopped_at" timestamp,
	"tf_state" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DeploymentLog" (
	"deployment_id" integer NOT NULL,
	"id" serial PRIMARY KEY,
	"message" text NOT NULL,
	"phase" text NOT NULL,
	"status" text NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DiscussionComment" (
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"member_id" uuid NOT NULL,
	"thread_id" uuid NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DiscussionThread" (
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"lab_id" integer NOT NULL,
	"member_id" uuid NOT NULL,
	"title" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Enrollment" (
	"course_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" serial PRIMARY KEY,
	"member_id" uuid NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Evaluation" (
	"assertion_id" integer NOT NULL,
	"executed_at" timestamp DEFAULT now() NOT NULL,
	"id" serial PRIMARY KEY,
	"output" text,
	"passed" boolean NOT NULL,
	"points_awarded" integer DEFAULT 0 NOT NULL,
	"submission_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Hint" (
	"content" text NOT NULL,
	"id" serial PRIMARY KEY,
	"lab_id" integer NOT NULL,
	"tier" integer DEFAULT 1 NOT NULL,
	"title" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Invitation" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"email" varchar(255) NOT NULL,
	"expires_at" timestamp NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"invited_by_user_id" uuid,
	"inviter_id" uuid,
	"organization_id" uuid NOT NULL,
	"role" text DEFAULT 'student' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"token" text UNIQUE,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Lab" (
	"blueprint" text,
	"bootstrap" text,
	"cloud_credential_id" uuid,
	"cloud_provider" text DEFAULT 'aws' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"description" text,
	"difficulty" text DEFAULT 'standard' NOT NULL,
	"estimated_hourly_cost" integer DEFAULT 25 NOT NULL,
	"id" serial PRIMARY KEY,
	"is_shared" boolean DEFAULT true NOT NULL,
	"learning_objectives" jsonb DEFAULT '[]' NOT NULL,
	"lesson_id" integer NOT NULL,
	"progressive_hints" jsonb DEFAULT '[]' NOT NULL,
	"title" text NOT NULL,
	"ttl_minutes" integer DEFAULT 120 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"validation_assertions" jsonb DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "LabSubmission" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deployment_id" integer,
	"enrollment_id" integer,
	"feedback_notes" text,
	"hints_viewed" jsonb DEFAULT '[]' NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"lab_id" integer NOT NULL,
	"member_id" uuid NOT NULL,
	"reflection_notes" text,
	"score" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"submitted_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"validation_results" jsonb DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "LearningObjective" (
	"description" text NOT NULL,
	"id" serial PRIMARY KEY,
	"lab_id" integer NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Lesson" (
	"course_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"description" text,
	"id" serial PRIMARY KEY,
	"order_index" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Member" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"role" text DEFAULT 'student' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Organization" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"current_spend" integer DEFAULT 0 NOT NULL,
	"description" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"logo" text,
	"max_concurrent_labs" integer DEFAULT 20 NOT NULL,
	"metadata" text,
	"monthly_budget" integer DEFAULT 1000 NOT NULL,
	"name" text NOT NULL,
	"slug" varchar(255) UNIQUE,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Session" (
	"active_organization_id" uuid,
	"active_team_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"impersonated_by" text,
	"ip_address" text,
	"token" text NOT NULL UNIQUE,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"user_agent" text,
	"user_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "SubmissionHintView" (
	"hint_id" integer NOT NULL,
	"id" serial PRIMARY KEY,
	"submission_id" uuid NOT NULL,
	"viewed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "User" (
	"ban_expires" timestamp,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"email" varchar(255) NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"full_name" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"image" text,
	"role" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Verification" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"identifier" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "Account" ("user_id");--> statement-breakpoint
CREATE INDEX "assertion_labId_idx" ON "Assertion" ("lab_id");--> statement-breakpoint
CREATE INDEX "cloudCredential_organizationId_idx" ON "CloudCredential" ("organization_id");--> statement-breakpoint
CREATE INDEX "course_organizationId_idx" ON "Course" ("organization_id");--> statement-breakpoint
CREATE INDEX "deployment_organizationId_idx" ON "Deployment" ("organization_id");--> statement-breakpoint
CREATE INDEX "deployment_labId_idx" ON "Deployment" ("lab_id");--> statement-breakpoint
CREATE INDEX "deployment_memberId_idx" ON "Deployment" ("member_id");--> statement-breakpoint
CREATE INDEX "deploymentLog_deploymentId_idx" ON "DeploymentLog" ("deployment_id");--> statement-breakpoint
CREATE INDEX "discussionComment_threadId_idx" ON "DiscussionComment" ("thread_id");--> statement-breakpoint
CREATE INDEX "discussionComment_memberId_idx" ON "DiscussionComment" ("member_id");--> statement-breakpoint
CREATE INDEX "discussionThread_labId_idx" ON "DiscussionThread" ("lab_id");--> statement-breakpoint
CREATE INDEX "discussionThread_memberId_idx" ON "DiscussionThread" ("member_id");--> statement-breakpoint
CREATE INDEX "enrollment_courseId_idx" ON "Enrollment" ("course_id");--> statement-breakpoint
CREATE INDEX "enrollment_memberId_idx" ON "Enrollment" ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "enrollment_course_member_idx" ON "Enrollment" ("course_id","member_id");--> statement-breakpoint
CREATE INDEX "evaluation_submissionId_idx" ON "Evaluation" ("submission_id");--> statement-breakpoint
CREATE INDEX "evaluation_assertionId_idx" ON "Evaluation" ("assertion_id");--> statement-breakpoint
CREATE UNIQUE INDEX "evaluation_sub_assert_idx" ON "Evaluation" ("submission_id","assertion_id");--> statement-breakpoint
CREATE INDEX "hint_labId_idx" ON "Hint" ("lab_id");--> statement-breakpoint
CREATE INDEX "invite_organizationId_idx" ON "Invitation" ("organization_id");--> statement-breakpoint
CREATE INDEX "invite_email_idx" ON "Invitation" ("email");--> statement-breakpoint
CREATE INDEX "invite_token_idx" ON "Invitation" ("token");--> statement-breakpoint
CREATE INDEX "lab_lessonId_idx" ON "Lab" ("lesson_id");--> statement-breakpoint
CREATE INDEX "submission_labId_idx" ON "LabSubmission" ("lab_id");--> statement-breakpoint
CREATE INDEX "submission_memberId_idx" ON "LabSubmission" ("member_id");--> statement-breakpoint
CREATE INDEX "learningObjective_labId_idx" ON "LearningObjective" ("lab_id");--> statement-breakpoint
CREATE INDEX "lesson_courseId_idx" ON "Lesson" ("course_id");--> statement-breakpoint
CREATE INDEX "member_organizationId_idx" ON "Member" ("organization_id");--> statement-breakpoint
CREATE INDEX "member_userId_idx" ON "Member" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "member_user_org_idx" ON "Member" ("user_id","organization_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "Session" ("user_id");--> statement-breakpoint
CREATE INDEX "submissionHintView_submissionId_idx" ON "SubmissionHintView" ("submission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "submissionHintView_sub_hint_idx" ON "SubmissionHintView" ("submission_id","hint_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "Verification" ("identifier");--> statement-breakpoint
ALTER TABLE "Account" ADD CONSTRAINT "Account_user_id_User_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Assertion" ADD CONSTRAINT "Assertion_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CloudCredential" ADD CONSTRAINT "CloudCredential_organization_id_Organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Course" ADD CONSTRAINT "Course_organization_id_Organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_enrollment_id_Enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_member_id_Member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_organization_id_Organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DeploymentLog" ADD CONSTRAINT "DeploymentLog_deployment_id_Deployment_id_fkey" FOREIGN KEY ("deployment_id") REFERENCES "Deployment"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DiscussionComment" ADD CONSTRAINT "DiscussionComment_member_id_Member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DiscussionComment" ADD CONSTRAINT "DiscussionComment_thread_id_DiscussionThread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "DiscussionThread"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DiscussionThread" ADD CONSTRAINT "DiscussionThread_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DiscussionThread" ADD CONSTRAINT "DiscussionThread_member_id_Member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_course_id_Course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "Course"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_member_id_Member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_assertion_id_Assertion_id_fkey" FOREIGN KEY ("assertion_id") REFERENCES "Assertion"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_submission_id_LabSubmission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "LabSubmission"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Hint" ADD CONSTRAINT "Hint_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invited_by_user_id_User_id_fkey" FOREIGN KEY ("invited_by_user_id") REFERENCES "User"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_inviter_id_User_id_fkey" FOREIGN KEY ("inviter_id") REFERENCES "User"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_organization_id_Organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Lab" ADD CONSTRAINT "Lab_cloud_credential_id_CloudCredential_id_fkey" FOREIGN KEY ("cloud_credential_id") REFERENCES "CloudCredential"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "Lab" ADD CONSTRAINT "Lab_lesson_id_Lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "Lesson"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "LabSubmission" ADD CONSTRAINT "LabSubmission_deployment_id_Deployment_id_fkey" FOREIGN KEY ("deployment_id") REFERENCES "Deployment"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "LabSubmission" ADD CONSTRAINT "LabSubmission_enrollment_id_Enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "LabSubmission" ADD CONSTRAINT "LabSubmission_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "LabSubmission" ADD CONSTRAINT "LabSubmission_member_id_Member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "LearningObjective" ADD CONSTRAINT "LearningObjective_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_course_id_Course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "Course"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Member" ADD CONSTRAINT "Member_organization_id_Organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Member" ADD CONSTRAINT "Member_user_id_User_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Session" ADD CONSTRAINT "Session_user_id_User_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "SubmissionHintView" ADD CONSTRAINT "SubmissionHintView_hint_id_Hint_id_fkey" FOREIGN KEY ("hint_id") REFERENCES "Hint"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "SubmissionHintView" ADD CONSTRAINT "SubmissionHintView_submission_id_LabSubmission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "LabSubmission"("id") ON DELETE CASCADE;