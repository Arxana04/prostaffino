CREATE TABLE "recruitment"."enquiry_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"author_id" uuid,
	"body" varchar(2000) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD COLUMN "hiring_brief" jsonb;--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD COLUMN "notice_version" varchar(50);--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD COLUMN "privacy_acknowledged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD COLUMN "assigned_staff_id" uuid;--> statement-breakpoint
ALTER TABLE "recruitment"."enquiry_notes" ADD CONSTRAINT "enquiry_notes_enquiry_id_corporate_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "recruitment"."corporate_enquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."enquiry_notes" ADD CONSTRAINT "enquiry_notes_author_id_staff_id_fk" FOREIGN KEY ("author_id") REFERENCES "recruitment"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "enquiry_notes_page_idx" ON "recruitment"."enquiry_notes" USING btree ("enquiry_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD CONSTRAINT "corporate_enquiries_assigned_staff_id_staff_id_fk" FOREIGN KEY ("assigned_staff_id") REFERENCES "recruitment"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "corporate_enquiries_created_idx" ON "recruitment"."corporate_enquiries" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD CONSTRAINT "corporate_enquiries_brief_notice" CHECK (num_nonnulls("recruitment"."corporate_enquiries"."hiring_brief", "recruitment"."corporate_enquiries"."notice_version", "recruitment"."corporate_enquiries"."privacy_acknowledged_at") IN (0, 3) AND ("recruitment"."corporate_enquiries"."hiring_brief" IS NULL OR jsonb_typeof("recruitment"."corporate_enquiries"."hiring_brief") = 'object'));
--> statement-breakpoint
REVOKE ALL ON recruitment.enquiry_notes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT (enquiry_id, author_id, body) ON recruitment.enquiry_notes TO prostaffino_admin;
GRANT INSERT (hiring_brief, notice_version, privacy_acknowledged_at) ON recruitment.corporate_enquiries TO prostaffino_intake;
GRANT UPDATE (assigned_staff_id) ON recruitment.corporate_enquiries TO prostaffino_admin;
UPDATE recruitment.schema_metadata SET version = 3 WHERE id = 1;
