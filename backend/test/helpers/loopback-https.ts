import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { request as httpsRequest } from 'node:https';
import type { Server } from 'node:net';
import { join } from 'node:path';

export function certificate(root: string) {
  const caKey = join(root, 'ca.key');
  const ca = join(root, 'ca.pem');
  const key = join(root, 'localhost.key');
  const csr = join(root, 'localhost.csr');
  const cert = join(root, 'localhost.pem');
  const config = join(root, 'openssl.cnf');
  writeFileSync(config, `[req]
distinguished_name = dn
[dn]
[ca_extensions]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
[localhost_extensions]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:localhost
`, { mode: 0o600 });
  const run = (args: string[]) => execFileSync('openssl', args, { stdio: 'pipe', timeout: 15000 });
  run(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '1', '-subj', '/CN=ProStaffino Loopback Test CA',
    '-config', config, '-extensions', 'ca_extensions', '-keyout', caKey, '-out', ca]);
  run(['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=localhost', '-config', config, '-keyout', key, '-out', csr]);
  run(['x509', '-req', '-in', csr, '-CA', ca, '-CAkey', caKey, '-CAcreateserial', '-days', '1', '-sha256',
    '-extfile', config, '-extensions', 'localhost_extensions', '-out', cert]);
  return { ca: readFileSync(ca), key: readFileSync(key), cert: readFileSync(cert) };
}

export async function listenLoopback(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Loopback server did not receive a port.');
  return address.port;
}

export async function closeLoopback(server: Server | undefined) {
  if (!server?.listening) return;
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

export function tlsFetch(ca?: Buffer) {
  return async (url: string, init?: RequestInit) => {
    const outgoing = new Request(url, init);
    const body = outgoing.body ? Buffer.from(await outgoing.arrayBuffer()) : null;
    if (body) outgoing.headers.set('Content-Length', String(body.length));
    return new Promise<Response>((resolve, reject) => {
      const request = httpsRequest(url, {
        ca, family: 4, agent: false, minVersion: 'TLSv1.2', method: outgoing.method,
        headers: Object.fromEntries(outgoing.headers),
      }, incoming => {
        const headers = new Headers();
        for (let index = 0; index < incoming.rawHeaders.length; index += 2) {
          headers.append(incoming.rawHeaders[index]!, incoming.rawHeaders[index + 1]!);
        }
        const parts: Buffer[] = [];
        incoming.on('data', (chunk: Buffer) => parts.push(chunk));
        incoming.on('error', reject);
        incoming.on('end', () => resolve(new Response(parts.length ? Buffer.concat(parts) : null, {
          status: incoming.statusCode ?? 500, headers,
        })));
      });
      request.once('error', reject);
      request.setTimeout(15000, () => request.destroy(new Error('Loopback HTTPS request timed out.')));
      request.end(body);
    });
  };
}
