import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { createConnection } from 'node:net';

async function command(name: string, path?: string) {
  const signal = AbortSignal.timeout(path ? 18_000 : 2500);
  const socket = createConnection({ host: '127.0.0.1', port: 55029 });
  const abort = () => socket.destroy(new Error('Scanner timeout'));
  signal.addEventListener('abort', abort, { once: true });

  const response = new Promise<string>((resolve, reject) => {
    let chunks = '';
    socket.on('error', reject);
    socket.on('close', () => reject(new Error('Incomplete scanner reply')));
    socket.on('data', (chunk: Buffer) => {
      chunks += chunk.toString('utf8');
      if (chunks.length > 4096) return reject(new Error('Invalid scanner reply'));
      const end = chunks.indexOf('\0');
      if (end >= 0) resolve(chunks.slice(0, end));
    });
  });

  const send = async () => {
    await once(socket, 'connect', { signal });
    socket.write('z' + name + '\0');
    if (path) {
      for await (const chunk of createReadStream(path, { signal, highWaterMark: 32_768 })) {
        const header = Buffer.alloc(4);
        header.writeUInt32BE(chunk.length);
        const writable = socket.write(Buffer.concat([header, chunk]));
        if (!writable) await once(socket, 'drain', { signal });
      }
      socket.write(Buffer.alloc(4));
    }
  };

  try {
    const [reply] = await Promise.all([response, send()]);
    return reply;
  } finally {
    signal.removeEventListener('abort', abort);
    socket.destroy();
  }
}

const maximumSignatureAge = 7 * 24 * 60 * 60_000;
export function signatureVersion(reply: string, now = Date.now()) {
  const match = /^ClamAV ([0-9]+\.[0-9]+\.[0-9]+)\/([0-9]+)\/(.+)$/.exec(reply.trim());
  if (!match) throw new Error('Scanner signature date missing');
  const timestamp = Date.parse(match[3]! + ' UTC');
  if (!Number.isFinite(timestamp) || timestamp > now + 3_600_000 || now - timestamp > maximumSignatureAge) {
    throw new Error('Scanner signatures are stale or invalid');
  }
  return 'ClamAV ' + match[1] + '/' + match[2];
}

export async function scanResume(path: string) {
  const version = await readScannerVersion();
  const result = await command('INSTREAM', path);
  if (result === 'stream: OK') return { verdict: 'clean', version } as const;
  if (/^stream: [^\r\n]{1,512} FOUND$/.test(result)) return { verdict: 'rejected', version } as const;
  throw new Error('Scanner did not return a definitive verdict');
}

export async function readScannerVersion() {
  return signatureVersion(await command('VERSION'));
}
