// These queries use $1 for the current staff ID and $2 for organization-wide access.
export const assignedRequirement = (column: string) => `($2::boolean OR EXISTS (
  SELECT 1 FROM recruitment.requirement_assignments ra
  WHERE ra.staff_id = $1 AND ra.requirement_id = ${column}
))`;

export const visibleCandidate = `c.state = 'active' AND c.retention_due_at > now()
  AND NOT EXISTS (SELECT 1 FROM recruitment.deletion_markers d WHERE d.candidate_id = c.id)
  AND NOT EXISTS (
    SELECT 1 FROM recruitment.privacy_requests p
    WHERE p.candidate_id = c.id AND p.kind IN ('withdrawal', 'deletion')
      AND p.state IN ('verified', 'in_review', 'resolved')
  )
  AND ($2::boolean OR EXISTS (
    SELECT 1 FROM recruitment.candidate_assignments ca WHERE ca.staff_id = $1 AND ca.candidate_id = c.id
  ) OR EXISTS (
    SELECT 1 FROM recruitment.applications scoped
    JOIN recruitment.requirement_assignments ra ON ra.requirement_id = scoped.requirement_id
    WHERE scoped.candidate_id = c.id AND ra.staff_id = $1
  ))`;
