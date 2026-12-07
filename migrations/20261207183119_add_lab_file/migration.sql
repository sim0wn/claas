CREATE TABLE "LabFile" (
	"blob_pathname" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" serial PRIMARY KEY,
	"kind" text NOT NULL,
	"lab_id" integer NOT NULL,
	"name" text NOT NULL,
	"sha256" text NOT NULL,
	"size" integer NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "labFile_labId_idx" ON "LabFile" ("lab_id");--> statement-breakpoint
CREATE UNIQUE INDEX "labFile_labId_name_key" ON "LabFile" ("lab_id","name");--> statement-breakpoint
ALTER TABLE "LabFile" ADD CONSTRAINT "LabFile_lab_id_Lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "Lab"("id") ON DELETE CASCADE;