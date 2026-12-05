const maxResumeBytes = 5_000_000;

async function json(response) {
  const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
  if (!response.ok || !body) {
    const error = new Error(body?.error?.message || 'The local application service is unavailable.');
    error.retryAfter = Number(response.headers.get('retry-after') || 0);
    throw error;
  }
  return body;
}

export async function getPrivacyNotice(signal) {
  return json(await fetch('/api/v1/public/privacy-notice', { cache: 'no-store', signal }));
}

export async function resumeMetadata(file) {
  if (!file || file.size < 1 || file.size > maxResumeBytes) throw new Error('Choose a nonempty PDF résumé up to 5 MB.');
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function submitCandidate(manifest, resume, idempotencyKey) {
  const form = new FormData();
  form.append('manifest', JSON.stringify({ ...manifest, turnstileToken: 'local-candidate-application' }));
  form.append('resume', resume, 'resume.pdf');
  return json(await fetch('/api/v1/public/candidate-submissions', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: form,
  }));
}
