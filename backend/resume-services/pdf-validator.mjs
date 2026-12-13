import { execFile } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdtemp, open, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { explicitSkills } from './skills.mjs';

const maxBytes = 5_000_000;
const run = promisify(execFile);
const limits = { timeout: 4500, maxBuffer: 3_000_000, killSignal: 'SIGKILL' };
const blocked = new Set([
  '/AA', '/OpenAction', '/JS', '/JavaScript', '/Launch', '/EmbeddedFile', '/EmbeddedFiles',
  '/Filespec', '/EF', '/AcroForm', '/XFA', '/RichMedia', '/SubmitForm', '/ImportData', '/GoToR',
  '/GoToE', '/Movie', '/Sound', '/3D', '/Rendition', '/Encrypt',
]);

function validateObjects(document) {
  if (document.version !== 2 || document.encrypt?.encrypted !== false
    || !Array.isArray(document.pages) || document.pages.length < 1 || document.pages.length > 80
    || !Array.isArray(document.qpdf) || Object.keys(document.qpdf[1] ?? {}).length > 6000) return false;
  const remaining = [document.qpdf];
  while (remaining.length) {
    const value = remaining.pop();
    if (typeof value === 'string' && blocked.has(value)) return false;
    if (value && typeof value === 'object') {
      for (const [name, nested] of Object.entries(value)) {
        if (blocked.has(name)) return false;
        remaining.push(nested);
      }
    }
  }
  return true;
}

async function plausiblePdf(path, length) {
  const handle = await open(path, 'r');
  try {
    const header = Buffer.alloc(16);
    const tail = Buffer.alloc(Math.min(length, 1024));
    await handle.read(header, 0, header.length, 0);
    await handle.read(tail, 0, tail.length, length - tail.length);
    return /^%PDF-(?:1\.[0-7]|2\.0)(?:\r|\n)/.test(header.toString('latin1'))
      && /%%EOF[\t\r\n ]*$/.test(tail.toString('latin1'));
  } finally {
    await handle.close();
  }
}

let active = 0;
const server = createServer({ requestTimeout: 9000, headersTimeout: 5000 }, async (request, response) => {
  if (request.method === 'GET' && request.url === '/health') return response.writeHead(204).end();
  const extract = request.url === '/extract-skills';
  const docx = request.url === '/validate-docx';
  if (request.method !== 'POST' || (!extract && !docx && request.url !== '/validate')) return response.writeHead(404).end();
  const length = Number(request.headers['content-length']);
  if (!Number.isInteger(length) || length < 1 || length > maxBytes) return response.writeHead(413).end();
  if (active >= 2) return response.writeHead(503).end();
  active += 1;
  let directory;
  try {
    directory = await mkdtemp('/tmp/resume-');
    const path = join(directory, docx ? 'resume.docx' : 'resume.pdf');
    let bytes = 0;
    await pipeline(request, new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        callback(bytes > maxBytes ? new Error('size limit') : null, chunk);
      },
    }), createWriteStream(path, { flags: 'wx', mode: 0o600 }));
    if (bytes !== length || (!docx && !(await plausiblePdf(path, bytes)))) return response.writeHead(422).end();
    try {
      if (docx) {
        await run('python3', ['-I', '/validator/docx-validator.py', path], limits);
        return response.writeHead(204).end();
      }
      await run('qpdf', ['--check', path], limits);
      const { stdout } = await run('qpdf', [
        '--json=2', '--json-key=encrypt', '--json-key=pages', '--json-key=qpdf', '--json-stream-data=none', path,
      ], limits);
      if (!validateObjects(JSON.parse(stdout))) return response.writeHead(422).end();
      if (extract) {
        const { stdout: text } = await run('pdftotext', ['-f', '1', '-l', '10', '-enc', 'UTF-8', '-nopgbrk', path, '-'], {
          ...limits, timeout: 3000, maxBuffer: 256_000,
        });
        const skills = explicitSkills(text);
        return response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          .end(JSON.stringify({ state: skills.length ? 'indexed' : 'needs_review', skills, parserVersion: 'explicit-skills-v1' }));
      }
    } catch (error) {
      if (docx ? error.code !== 2 : error.code === 'ENOENT' || error.code === 'EAGAIN') return response.writeHead(503).end();
      return response.writeHead(422).end();
    }
    return response.writeHead(204).end();
  } catch {
    if (!response.destroyed) response.writeHead(503).end();
  } finally {
    active -= 1;
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
});

server.listen(8080, '0.0.0.0');
