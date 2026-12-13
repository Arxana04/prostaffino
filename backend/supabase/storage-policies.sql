\set ON_ERROR_STOP on

-- Run on the Supabase project's default postgres database. Use three existing Auth user IDs.
BEGIN;
CREATE TEMP TABLE storage_principals (id uuid PRIMARY KEY) ON COMMIT DROP;
INSERT INTO storage_principals VALUES (:'intake_uid'), (:'download_uid'), (:'worker_uid');
DO $$
BEGIN
  IF (SELECT count(*) FROM auth.users WHERE id IN (SELECT id FROM storage_principals)) <> 3 THEN
    RAISE EXCEPTION 'All three storage identities must exist in Supabase Auth';
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
  ('resume-quarantine', 'resume-quarantine', false, 5000000, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('resume-approved', 'resume-approved', false, 5000000, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO NOTHING;

UPDATE storage.buckets SET allowed_mime_types = ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
WHERE id IN ('resume-quarantine', 'resume-approved') AND NOT public AND file_size_limit = 5000000
  AND allowed_mime_types = ARRAY['application/pdf'];

DO $$
BEGIN
  IF (SELECT count(*) FROM storage.buckets WHERE id IN ('resume-quarantine', 'resume-approved')
    AND NOT public AND file_size_limit = 5000000 AND allowed_mime_types = ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']) <> 2 THEN
    RAISE EXCEPTION 'Résumé buckets must be private, limited to PDF and DOCX, and capped at 5000000 bytes';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.objects'::regclass) THEN
    RAISE EXCEPTION 'Storage object RLS must be enabled';
  END IF;
END $$;

-- Restrictive policies keep these buckets scoped even if an unrelated permissive policy exists.
DROP POLICY IF EXISTS prostaffino_resume_read_guard ON storage.objects;
CREATE POLICY prostaffino_resume_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO PUBLIC USING (
  bucket_id NOT IN ('resume-quarantine', 'resume-approved') OR (
    name ~ '^[a-f0-9-]{36}\.(pdf|docx)$' AND
    ((SELECT auth.uid()) = :'worker_uid'::uuid OR (bucket_id = 'resume-approved' AND (SELECT auth.uid()) = :'download_uid'::uuid))));
DROP POLICY IF EXISTS prostaffino_resume_insert_guard ON storage.objects;
CREATE POLICY prostaffino_resume_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK (
  bucket_id NOT IN ('resume-quarantine', 'resume-approved') OR (
    name ~ '^[a-f0-9-]{36}\.(pdf|docx)$' AND
    ((bucket_id = 'resume-quarantine' AND (SELECT auth.uid()) = :'intake_uid'::uuid)
      OR (bucket_id = 'resume-approved' AND (SELECT auth.uid()) = :'worker_uid'::uuid))));
DROP POLICY IF EXISTS prostaffino_resume_update_guard ON storage.objects;
CREATE POLICY prostaffino_resume_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO PUBLIC
  USING (bucket_id NOT IN ('resume-quarantine', 'resume-approved'))
  WITH CHECK (bucket_id NOT IN ('resume-quarantine', 'resume-approved'));
DROP POLICY IF EXISTS prostaffino_resume_delete_guard ON storage.objects;
CREATE POLICY prostaffino_resume_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO PUBLIC USING (
  bucket_id NOT IN ('resume-quarantine', 'resume-approved') OR (SELECT auth.uid()) = :'worker_uid'::uuid);

DROP POLICY IF EXISTS prostaffino_resume_read ON storage.objects;
CREATE POLICY prostaffino_resume_read ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id IN ('resume-quarantine', 'resume-approved') AND
  ((SELECT auth.uid()) = :'worker_uid'::uuid OR (bucket_id = 'resume-approved' AND (SELECT auth.uid()) = :'download_uid'::uuid)));
DROP POLICY IF EXISTS prostaffino_resume_insert ON storage.objects;
CREATE POLICY prostaffino_resume_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  (bucket_id = 'resume-quarantine' AND (SELECT auth.uid()) = :'intake_uid'::uuid)
  OR (bucket_id = 'resume-approved' AND (SELECT auth.uid()) = :'worker_uid'::uuid));
DROP POLICY IF EXISTS prostaffino_resume_delete ON storage.objects;
CREATE POLICY prostaffino_resume_delete ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id IN ('resume-quarantine', 'resume-approved') AND (SELECT auth.uid()) = :'worker_uid'::uuid);

COMMIT;
