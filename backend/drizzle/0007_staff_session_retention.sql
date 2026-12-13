UPDATE recruitment.schema_metadata SET version = 2 WHERE id = 1;
--> statement-breakpoint
CREATE FUNCTION recruitment.trim_local_staff_sessions() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  UPDATE recruitment.staff_sessions
    SET encrypted_provider_tokens = NULL, revoked_at = coalesce(revoked_at, now()), updated_at = now()
    WHERE id IN (
      SELECT id FROM recruitment.staff_sessions
      WHERE idle_expires_at <= now() AND encrypted_provider_tokens IS NOT NULL
      ORDER BY idle_expires_at LIMIT 250 FOR UPDATE SKIP LOCKED
    );

  DELETE FROM recruitment.staff_sessions WHERE id IN (
    SELECT id FROM recruitment.staff_sessions WHERE idle_expires_at <= now() - interval '7 days'
    ORDER BY idle_expires_at LIMIT 250 FOR UPDATE SKIP LOCKED
  )
$$;
REVOKE ALL ON FUNCTION recruitment.trim_local_staff_sessions() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION recruitment.trim_local_staff_sessions() TO prostaffino_worker;
