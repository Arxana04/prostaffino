import { createConnection, createServer } from 'node:net';

const port = 8080;
const bridge = createServer(client => {
  const upstream = createConnection({ host: 'validator', port });
  client.setTimeout(20_000, () => client.destroy());
  upstream.setTimeout(20_000, () => upstream.destroy());
  client.on('error', () => upstream.destroy());
  upstream.on('error', () => client.destroy());
  client.on('close', () => upstream.destroy());
  upstream.on('close', () => client.destroy());
  client.pipe(upstream).pipe(client);
});
bridge.maxConnections = 12;
bridge.listen(port, '0.0.0.0');
