ALTER TABLE recruitment.candidates ADD COLUMN source_job_slug varchar(64);
ALTER TABLE recruitment.candidates ADD CONSTRAINT candidates_source_job_slug_format
  CHECK (source_job_slug IS NULL OR source_job_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
GRANT INSERT (source_job_slug) ON recruitment.candidates TO prostaffino_intake;
--> statement-breakpoint
CREATE TABLE recruitment.website_daily_metrics (
  day date NOT NULL,
  event varchar(32) NOT NULL,
  context varchar(16) NOT NULL,
  total integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day,event,context),
  CHECK (total >= 0),
  CHECK (event IN ('page_view','cta_click','job_interaction','form_started','form_abandoned','upload_failure','submission_failure')),
  CHECK (context IN ('home','about','apply','employers','contact','privacy','application','enquiry','site','job'))
);
REVOKE ALL ON recruitment.website_daily_metrics FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON recruitment.website_daily_metrics TO prostaffino_admin;
--> statement-breakpoint
CREATE FUNCTION recruitment.record_local_website_metric(event_name text, context_name text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  INSERT INTO recruitment.website_daily_metrics (day,event,context,total) VALUES (CURRENT_DATE,event_name,context_name,1)
  ON CONFLICT (day,event,context) DO UPDATE SET total = least(recruitment.website_daily_metrics.total + 1, 10000000)
$$;
REVOKE ALL ON FUNCTION recruitment.record_local_website_metric(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION recruitment.record_local_website_metric(text,text) TO prostaffino_intake;

CREATE FUNCTION recruitment.trim_local_website_metrics() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  DELETE FROM recruitment.website_daily_metrics WHERE day < CURRENT_DATE - 90
$$;
REVOKE ALL ON FUNCTION recruitment.trim_local_website_metrics() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION recruitment.trim_local_website_metrics() TO prostaffino_worker;
