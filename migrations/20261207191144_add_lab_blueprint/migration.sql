CREATE TABLE "LabBlueprint" (
	"blob_pathname" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" serial PRIMARY KEY,
	"sha256" text NOT NULL,
	"size" integer NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Lab" ADD COLUMN "blueprint_id" integer;--> statement-breakpoint
ALTER TABLE "Lab" ADD CONSTRAINT "Lab_blueprint_id_LabBlueprint_id_fkey" FOREIGN KEY ("blueprint_id") REFERENCES "LabBlueprint"("id") ON DELETE SET NULL;