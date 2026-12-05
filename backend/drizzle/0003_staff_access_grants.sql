GRANT SELECT (email, login_identifier) ON recruitment.staff TO prostaffino_auth;
GRANT SELECT (email, provider_user_id, invitation_ref, login_identifier)
  ON recruitment.staff TO prostaffino_admin;
GRANT INSERT (email, display_name, role, state, invitation_ref, invited_by, provider_user_id)
  ON recruitment.staff TO prostaffino_admin;
GRANT UPDATE (role, state, updated_at)
  ON recruitment.staff TO prostaffino_admin;
GRANT SELECT (staff_id, revoked_at) ON recruitment.staff_sessions TO prostaffino_admin;
GRANT UPDATE (revoked_at, encrypted_provider_tokens)
  ON recruitment.staff_sessions TO prostaffino_admin;
