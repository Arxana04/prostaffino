ALTER TYPE "recruitment"."job_kind" ADD VALUE 'resume_extract';--> statement-breakpoint
CREATE TABLE "recruitment"."resume_extractions" (
	"object_id" uuid PRIMARY KEY NOT NULL,
	"source_sha256" varchar(64) NOT NULL,
	"parser_version" varchar(40) NOT NULL,
	"state" varchar(20) NOT NULL,
	"skills" text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_extractions_state" CHECK (("recruitment"."resume_extractions"."state" = 'indexed' AND cardinality("recruitment"."resume_extractions"."skills") BETWEEN 1 AND 25) OR ("recruitment"."resume_extractions"."state" = 'needs_review' AND cardinality("recruitment"."resume_extractions"."skills") = 0)),
	CONSTRAINT "resume_extractions_digest" CHECK ("recruitment"."resume_extractions"."source_sha256" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
ALTER TABLE "recruitment"."resume_extractions" ADD CONSTRAINT "resume_extractions_object_id_resume_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "recruitment"."resume_objects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resume_extractions_skills_idx" ON "recruitment"."resume_extractions" USING gin ("skills");--> statement-breakpoint
CREATE INDEX "candidates_professional_search_idx" ON "recruitment"."candidates" USING gin (to_tsvector('simple'::regconfig, "preferred_role" || ' ' || "location" || ' ' || coalesce("qualifications", '')));
--> statement-breakpoint
REVOKE ALL ON recruitment.resume_extractions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON recruitment.resume_extractions TO prostaffino_admin, prostaffino_worker;
GRANT INSERT (object_id, source_sha256, parser_version, state, skills) ON recruitment.resume_extractions TO prostaffino_worker;
UPDATE recruitment.schema_metadata SET version = 4 WHERE id = 1;
