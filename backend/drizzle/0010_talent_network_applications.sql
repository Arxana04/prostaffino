ALTER TABLE "recruitment"."resume_objects" DROP CONSTRAINT "resume_objects_pdf";--> statement-breakpoint
DROP INDEX "recruitment"."candidates_professional_search_idx";--> statement-breakpoint
ALTER TABLE "recruitment"."candidates" ALTER COLUMN "experience_years" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "recruitment"."candidates" ALTER COLUMN "preferred_role" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "recruitment"."resume_objects" ALTER COLUMN "media_type" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "recruitment"."resume_objects" ALTER COLUMN "media_type" SET DEFAULT 'application/pdf';--> statement-breakpoint
ALTER TABLE "recruitment"."candidates" ADD COLUMN "talent_profile" jsonb;--> statement-breakpoint
CREATE INDEX "candidates_professional_search_idx" ON "recruitment"."candidates" USING gin (to_tsvector('simple'::regconfig, coalesce("preferred_role", '') || ' ' || "location" || ' ' || coalesce("qualifications", '') || ' ' || coalesce("talent_profile"->>'keySkills', '')));--> statement-breakpoint
ALTER TABLE "recruitment"."candidates" ADD CONSTRAINT "candidates_application_fields" CHECK (("recruitment"."candidates"."talent_profile" IS NULL AND "recruitment"."candidates"."experience_years" IS NOT NULL AND "recruitment"."candidates"."preferred_role" IS NOT NULL) OR ("recruitment"."candidates"."talent_profile" IS NOT NULL AND "recruitment"."candidates"."experience_years" IS NULL AND jsonb_typeof("recruitment"."candidates"."talent_profile") = 'object' AND "recruitment"."candidates"."talent_profile" ?& ARRAY['relocation', 'experienceBand', 'noticePeriod', 'keySkills', 'accuracyConfirmed'] AND "recruitment"."candidates"."talent_profile"->'accuracyConfirmed' = 'true'::jsonb));--> statement-breakpoint
ALTER TABLE "recruitment"."resume_objects" ADD CONSTRAINT "resume_objects_document" CHECK ("recruitment"."resume_objects"."media_type" IN ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') AND "recruitment"."resume_objects"."size_bytes" BETWEEN 1 AND 5000000);
--> statement-breakpoint
GRANT INSERT (talent_profile) ON recruitment.candidates TO prostaffino_intake;
GRANT INSERT (media_type) ON recruitment.resume_objects TO prostaffino_intake;
INSERT INTO recruitment.notice_versions (version, locale, purpose, notice_text, published_at)
VALUES ('talent-network-v1', 'en', 'recruitment',
  'Pro Staffino uses your contact details, professional information, declaration and resume to review your profile and consider you for relevant career opportunities. Your resume is stored privately and checked for malware. Only authorised personnel may access your information for permitted recruitment purposes. We retain the profile according to our recruitment retention policy. Use the privacy request form to request access, correction or deletion, or to withdraw your consent.',
  now());
UPDATE recruitment.schema_metadata SET version = 5 WHERE id = 1;
