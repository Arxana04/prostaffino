-- Intake can request verification without having SELECT access to candidate contact data.
CREATE FUNCTION recruitment.start_local_privacy_case(mailbox text, request_kind recruitment.privacy_kind)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  matches uuid[];
  case_id uuid;
BEGIN
  SELECT array_agg(match.id ORDER BY match.id) INTO matches
  FROM (
    SELECT c.id FROM recruitment.candidates c
    WHERE c.email = mailbox AND c.state <> 'purging'
      AND NOT EXISTS (SELECT 1 FROM recruitment.deletion_markers d WHERE d.candidate_id = c.id)
    ORDER BY c.id LIMIT 2
  ) match;

  INSERT INTO recruitment.privacy_requests (kind, candidate_id, delivery_route_ref, due_at)
  VALUES (request_kind, CASE WHEN cardinality(matches) = 1 THEN matches[1] END,
    matches[1], now() + interval '30 days')
  RETURNING id INTO case_id;
  IF matches[1] IS NOT NULL THEN
    INSERT INTO recruitment.background_jobs (kind, payload, dedupe_key)
    VALUES ('privacy_verification', jsonb_build_object('privacyId', case_id), case_id::text);
  END IF;
  RETURN case_id;
END;
$$;
REVOKE ALL ON FUNCTION recruitment.start_local_privacy_case(text, recruitment.privacy_kind) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION recruitment.start_local_privacy_case(text, recruitment.privacy_kind) TO prostaffino_intake;
--> statement-breakpoint
CREATE FUNCTION recruitment.prepare_local_privacy_mail(job_id uuid, job_lease uuid, proof_digest text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  case_id uuid;
  mailbox text;
BEGIN
  SELECT p.id, c.email INTO case_id, mailbox
  FROM recruitment.background_jobs j
    JOIN recruitment.privacy_requests p ON p.id::text = j.dedupe_key
    JOIN recruitment.candidates c ON c.id = p.delivery_route_ref
  WHERE j.id = job_id AND j.lease_token = job_lease AND j.kind = 'privacy_verification'
    AND j.state = 'running' AND j.lease_expires_at > now()
    AND p.state = 'awaiting_verification' AND p.due_at > now() AND c.state <> 'purging'
  FOR UPDATE OF p;
  IF case_id IS NULL THEN RETURN NULL; END IF;

  INSERT INTO recruitment.privacy_verification_challenges (privacy_request_id, token_digest, expires_at)
  VALUES (case_id, proof_digest, now() + interval '30 minutes')
  ON CONFLICT (token_digest) DO NOTHING;
  IF NOT EXISTS (
    SELECT 1 FROM recruitment.privacy_verification_challenges h
    WHERE h.privacy_request_id = case_id AND h.token_digest = proof_digest
      AND h.used_at IS NULL AND h.expires_at > now()
  ) THEN RETURN NULL; END IF;
  RETURN mailbox;
END;
$$;
REVOKE ALL ON FUNCTION recruitment.prepare_local_privacy_mail(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION recruitment.prepare_local_privacy_mail(uuid, uuid, text) TO prostaffino_worker;
--> statement-breakpoint
CREATE FUNCTION recruitment.redeem_local_privacy_proof(proof_digest text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  case_id uuid;
BEGIN
  SELECT p.id INTO case_id
  FROM recruitment.privacy_verification_challenges h
    JOIN recruitment.privacy_requests p ON p.id = h.privacy_request_id
    JOIN recruitment.candidates c ON c.id = p.delivery_route_ref
  WHERE h.token_digest = proof_digest AND h.used_at IS NULL AND h.expires_at > now()
    AND h.attempts < 5 AND p.state = 'awaiting_verification' AND p.due_at > now() AND c.state <> 'purging'
  FOR UPDATE OF p;
  IF case_id IS NULL THEN RETURN NULL; END IF;
  UPDATE recruitment.privacy_verification_challenges
    SET used_at = now(), attempts = attempts + 1
    WHERE token_digest = proof_digest AND used_at IS NULL AND expires_at > now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE recruitment.privacy_requests
    SET state = 'verified', verified_at = now(), updated_at = now()
    WHERE id = case_id AND state = 'awaiting_verification';
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN case_id;
END;
$$;
REVOKE ALL ON FUNCTION recruitment.redeem_local_privacy_proof(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION recruitment.redeem_local_privacy_proof(text) TO prostaffino_intake;
--> statement-breakpoint
GRANT SELECT ON recruitment.retention_policy TO prostaffino_purge;
GRANT SELECT (candidate_id) ON recruitment.deletion_markers TO prostaffino_admin, prostaffino_worker;
GRANT UPDATE (hold_until, state, updated_at) ON recruitment.candidates TO prostaffino_admin;
GRANT SELECT (id, kind, dedupe_key, state) ON recruitment.background_jobs TO prostaffino_admin;
GRANT INSERT (kind, payload, dedupe_key) ON recruitment.background_jobs TO prostaffino_admin, prostaffino_purge;
GRANT SELECT (id, candidate_id) ON recruitment.submission_requests TO prostaffino_purge;
GRANT SELECT (id, delivery_route_ref) ON recruitment.privacy_requests TO prostaffino_purge;
GRANT UPDATE (delivery_route_ref) ON recruitment.privacy_requests TO prostaffino_purge;
GRANT SELECT (id, kind, object_id, state, lease_token, lease_expires_at), UPDATE (updated_at)
  ON recruitment.background_jobs TO prostaffino_purge;
GRANT DELETE ON recruitment.background_jobs TO prostaffino_purge;
CREATE INDEX IF NOT EXISTS privacy_cases_reviewer_idx ON recruitment.privacy_requests (reviewer_id, created_at DESC, id DESC)
WHERE verified_at IS NOT NULL;
--> statement-breakpoint
CREATE FUNCTION recruitment.trim_local_privacy_and_audit() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  max_audit_age int;
BEGIN
  SELECT audit_days INTO max_audit_age FROM recruitment.retention_policy
  WHERE effective_at <= now() ORDER BY effective_at DESC, version DESC LIMIT 1;
  IF max_audit_age IS NOT NULL THEN
    DELETE FROM recruitment.audit_logs WHERE id IN (
      SELECT id FROM recruitment.audit_logs WHERE occurred_at < now() - make_interval(days => max_audit_age)
      ORDER BY occurred_at, id LIMIT 200
    );
  END IF;
  DELETE FROM recruitment.privacy_verification_challenges WHERE id IN (
    SELECT id FROM recruitment.privacy_verification_challenges WHERE expires_at <= now() ORDER BY expires_at LIMIT 200
  );
  -- Unverified cases carry no approved privacy action. Remove them after their response window.
  UPDATE recruitment.privacy_requests SET delivery_route_ref = NULL, candidate_id = NULL, updated_at = now()
    WHERE id IN (
      SELECT id FROM recruitment.privacy_requests WHERE state = 'awaiting_verification'
        AND due_at <= now() AND (delivery_route_ref IS NOT NULL OR candidate_id IS NOT NULL)
      ORDER BY due_at LIMIT 200
    );
END;
$$;
REVOKE ALL ON FUNCTION recruitment.trim_local_privacy_and_audit() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION recruitment.trim_local_privacy_and_audit() TO prostaffino_purge;
--> statement-breakpoint
CREATE FUNCTION recruitment.local_operational_counts()
RETURNS TABLE(dead_jobs bigint, delayed_jobs bigint, rejected_resumes bigint, storage_bytes bigint,
  denied_logins bigint, overdue_cases bigint, download_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT
    (SELECT count(*) FROM recruitment.background_jobs WHERE state = 'dead' AND kind <> 'operational_alert'),
    (SELECT count(*) FROM recruitment.background_jobs WHERE kind <> 'operational_alert'
      AND ((state = 'pending' AND run_after < now() - interval '10 minutes')
         OR (state = 'running' AND lease_expires_at < now() - interval '2 minutes'))),
    (SELECT count(*) FROM recruitment.resume_objects WHERE state = 'rejected'
      AND scan_version LIKE 'ClamAV %' AND verdict_at >= now() - interval '1 hour'),
    (SELECT coalesce(sum(size_bytes), 0) FROM recruitment.resume_objects
      WHERE state IN ('pending', 'scanning', 'approved', 'purging')),
    (SELECT count(*) FROM recruitment.audit_logs WHERE action IN ('login.denied', 'mfa.denied')
      AND outcome = 'denied' AND occurred_at >= now() - interval '15 minutes'),
    (SELECT count(*) FROM recruitment.privacy_requests WHERE state IN ('verified', 'in_review') AND due_at <= now()),
    (SELECT count(*) FROM recruitment.audit_logs WHERE action = 'resume.download.authorized'
      AND outcome = 'success' AND occurred_at >= now() - interval '15 minutes');
$$;
REVOKE ALL ON FUNCTION recruitment.local_operational_counts() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION recruitment.local_operational_counts() TO prostaffino_worker, prostaffino_audit_read;

CREATE VIEW recruitment.local_operational_alerts AS
  SELECT id, payload->>'code' AS code, state, created_at, updated_at, attempts
  FROM recruitment.background_jobs WHERE kind = 'operational_alert';
REVOKE ALL ON recruitment.local_operational_alerts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON recruitment.local_operational_alerts TO prostaffino_audit_read;
