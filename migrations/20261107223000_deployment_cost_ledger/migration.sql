ALTER TABLE "Organization" ADD COLUMN "reserved_spend" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "Deployment" ADD COLUMN "actual_cost" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "Deployment" ADD COLUMN "estimated_cost" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "Deployment" ADD COLUMN "reserved_cost" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TABLE "DeploymentCostEntry" (
	"amount_cents" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deployment_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"lab_id" integer NOT NULL,
	"metadata" jsonb,
	"occurred_at" timestamp DEFAULT now() NOT NULL,
	"organization_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "DeploymentCostEntry" ADD CONSTRAINT "DeploymentCostEntry_deployment_id_Deployment_id_fk" FOREIGN KEY ("deployment_id") REFERENCES "public"."Deployment"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "DeploymentCostEntry" ADD CONSTRAINT "DeploymentCostEntry_lab_id_Lab_id_fk" FOREIGN KEY ("lab_id") REFERENCES "public"."Lab"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "DeploymentCostEntry" ADD CONSTRAINT "DeploymentCostEntry_organization_id_Organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."Organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "deploymentCostEntry_deploymentId_idx" ON "DeploymentCostEntry" USING btree ("deployment_id");
--> statement-breakpoint
CREATE INDEX "deploymentCostEntry_labId_idx" ON "DeploymentCostEntry" USING btree ("lab_id");
--> statement-breakpoint
CREATE INDEX "deploymentCostEntry_organizationId_idx" ON "DeploymentCostEntry" USING btree ("organization_id");
