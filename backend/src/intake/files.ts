import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { maxResumeBytes } from './config.js';
import { resumeMediaTypes } from './resume-formats.js';
import type { ResumeFormat } from './resume-formats.js';

export class IntakeFailure extends Error {
  constructor(
    readonly statusCode: 400 | 403 | 409 | 413 | 415 | 422 | 429 | 503,
    readonly publicCode: string,
    readonly publicMessage: string,
  ) { super(publicMessage); }
}

export const unavailable = () => new IntakeFailure(503, 'UNAVAILABLE', 'Applications are temporarily unavailable. Try again shortly.');
export const tooLarge = () => new IntakeFailure(413, 'UPLOAD_TOO_LARGE', 'The résumé must be 5 MB or smaller.');
export const invalidPdf = () => new IntakeFailure(422, 'UNSAFE_PDF', 'Upload a valid, unencrypted PDF without embedded files or active content.');
export const invalidResume = (format: ResumeFormat) => format === 'pdf' ? invalidPdf()
  : new IntakeFailure(422, 'UNSAFE_DOCX', 'Upload a valid, unencrypted DOCX without macros, linked files or embedded objects.');
const spoolRoot = fileURLToPath(new URL('../../.local/resume-spool/', import.meta.url));

export async function spool(source: Readable) {
  let directory: string | undefined;
  let bytes = 0;
  const digest = createHash('sha256');
  try {
    await mkdir(spoolRoot, { recursive: true, mode: 0o700 });
    directory = await mkdtemp(join(spoolRoot, 'resume-'));
    const path = join(directory, 'document');
    await pipeline(source, new Transform({
      transform(chunk: Buffer, _encoding, done) {
        bytes += chunk.length;
        if (bytes > maxResumeBytes) return done(tooLarge());
        digest.update(chunk);
        done(null, chunk);
      },
    }), createWriteStream(path, { mode: 0o600, flags: 'wx' }), { signal: AbortSignal.timeout(12_000) });
    if (!bytes) throw invalidPdf();
    const cleanupDirectory = directory;
    return {
      path, bytes, digest: digest.digest('hex'),
      cleanup: () => rm(cleanupDirectory, { force: true, recursive: true }),
    };
  } catch (error) {
    source.destroy();
    if (directory) await rm(directory, { force: true, recursive: true }).catch(() => {});
    throw error;
  }
}

export async function validateResume(path: string, bytes: number, format: ResumeFormat) {
  const stream = createReadStream(path);
  try {
    const payload = {
      method: 'POST', headers: { 'Content-Length': String(bytes), 'Content-Type': resumeMediaTypes[format] },
      body: stream, duplex: 'half', signal: AbortSignal.timeout(12_000), redirect: 'error',
    } as unknown as RequestInit;
    const response = await fetch('http://127.0.0.1:55028/' + (format === 'docx' ? 'validate-docx' : 'validate'), payload);
    if (response.status === 422) throw invalidResume(format);
    if (response.status !== 204) throw unavailable();
  } catch (error) {
    if (error instanceof IntakeFailure) throw error;
    throw unavailable();
  } finally {
    stream.destroy();
  }
}

export const validatePdf = (path: string, bytes: number) => validateResume(path, bytes, 'pdf');

export async function cleanStaleSpool(cutoff: Date) {
  const folders = await readdir(spoolRoot, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  for (const folder of folders.filter(entry => entry.isDirectory() && /^resume-[A-Za-z0-9]{6}$/.test(entry.name))) {
    const path = join(spoolRoot, folder.name);
    const details = await stat(path).catch(() => undefined);
    if (details && details.mtime < cutoff) await rm(path, { force: true, recursive: true });
  }
}
