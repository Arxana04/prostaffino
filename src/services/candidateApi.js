const maxResumeBytes = 5_000_000;
const resumeTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

async function json(response) {
  const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
  if (!response.ok || !body) {
    const error = new Error(body?.error?.message || 'The local application service is unavailable.');
    error.code = body?.error?.code;
    error.retryAfter = Number(response.headers.get('retry-after') || 0);
    throw error;
  }
  return body;
}

export async function getPrivacyNotice(signal, talentNetwork = false) {
  const url = talentNetwork ? '/api/v1/public/talent-network-notice' : '/api/v1/public/privacy-notice';
  return json(await fetch(url, { cache: 'no-store', signal }));
}

export async function resumeMetadata(file) {
  if (!file || file.size < 1 || file.size > maxResumeBytes) throw new Error('Choose a nonempty PDF or DOCX resume up to 5 MB.');
  const format = /\.(pdf|docx)$/i.exec(file.name)?.[1].toLowerCase();
  if (!format) throw new Error('Choose a PDF or DOCX resume.');
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return { format, sha256 };
}

export async function submitCandidate(manifest, resume, idempotencyKey) {
  const form = new FormData();
  form.append('manifest', JSON.stringify(manifest));
  form.append('resume', new Blob([resume], { type: resumeTypes[manifest.resumeFormat] }), 'resume.' + manifest.resumeFormat);
  return json(await fetch('/api/v1/public/candidate-submissions', {
    method: 'POST',
    signal: AbortSignal.timeout(35000),
    headers: { 'Idempotency-Key': idempotencyKey },
    body: form,
  }));
}
