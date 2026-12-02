CREATE TABLE "DeploymentOutput" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deployment_id" integer NOT NULL,
	"id" integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	"key" text NOT NULL,
	"sensitive" boolean DEFAULT false NOT NULL,
	"type" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "DeploymentOutput" ADD CONSTRAINT "DeploymentOutput_deployment_id_Deployment_id_fk" FOREIGN KEY ("deployment_id") REFERENCES "public"."Deployment"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "deploymentOutput_deploymentId_idx" ON "DeploymentOutput" USING btree ("deployment_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "deploymentOutput_deployment_key_idx" ON "DeploymentOutput" USING btree ("deployment_id","key");
