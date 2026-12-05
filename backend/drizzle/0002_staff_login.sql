ALTER TABLE "recruitment"."staff" ADD COLUMN "email" varchar(254);--> statement-breakpoint
ALTER TABLE "recruitment"."staff" ADD COLUMN "login_identifier" varchar(80);--> statement-breakpoint
ALTER TABLE "recruitment"."staff" ADD CONSTRAINT "staff_email_unique" UNIQUE("email");--> statement-breakpoint
ALTER TABLE "recruitment"."staff" ADD CONSTRAINT "staff_login_identifier_unique" UNIQUE("login_identifier");--> statement-breakpoint
ALTER TABLE "recruitment"."staff" ADD CONSTRAINT "staff_email_normalized" CHECK ("recruitment"."staff"."email" IS NULL OR "recruitment"."staff"."email" = lower("recruitment"."staff"."email"));--> statement-breakpoint
ALTER TABLE "recruitment"."staff" ADD CONSTRAINT "staff_login_normalized" CHECK ("recruitment"."staff"."login_identifier" IS NULL OR "recruitment"."staff"."login_identifier" ~ '^[a-z0-9][a-z0-9._-]{2,79}$');