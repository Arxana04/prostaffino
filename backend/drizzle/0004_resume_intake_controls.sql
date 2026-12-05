INSERT INTO recruitment.notice_versions (version, locale, purpose, notice_text, published_at)
VALUES (
  'local-recruitment-v1', 'en', 'recruitment',
  'ProStaffino collects the contact and recruitment information in this form to review applications. Your PDF is stored privately and checked for malware before it can be approved. This localhost environment is for synthetic testing. Use sample information and sample résumés. The development retention setting is configurable. Applications in this environment are not sent to employers.',
  now()
);
--> statement-breakpoint
CREATE FUNCTION recruitment.intake_pressure() RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT
    coalesce((SELECT sum(size_bytes) FROM recruitment.resume_objects WHERE state IN ('pending', 'scanning')), 0)
    + (SELECT count(*) * 5000000 FROM recruitment.submission_requests
       WHERE operation = 'candidate' AND state = 'reserved' AND lease_expires_at > now());
$$;
REVOKE ALL ON FUNCTION recruitment.intake_pressure() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION recruitment.intake_pressure() TO prostaffino_intake;
GRANT SELECT (window_expires_at) ON recruitment.rate_limit_windows TO prostaffino_worker;
