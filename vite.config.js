import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const localOrigin = { port: 3000, host: '127.0.0.1', strictPort: true }
const stagingOrigin = { ...localOrigin, port: 3100 }
const apiPath = /^\/api\/v1(?:\/|$)/
const apiProxy = {
  [apiPath.source]: { target: 'http://127.0.0.1:4001', changeOrigin: false },
}
const stagingApiProxy = {
  [apiPath.source]: { target: 'http://127.0.0.1:4401', changeOrigin: false },
}
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

function rejectPrivatePaths(request, response, next) {
  const rawPath = request.url.split('?')[0];
  if (apiPath.test(rawPath)) return next();
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    response.statusCode = 400;
    response.end();
    return;
  }
  if (/(?:^|[\\/])(?:\.env(?:\.|[\\/]|$)|\.(?:git|local)(?:[\\/]|$)|backend(?:[\\/]|$))/i.test(pathname)) {
    response.statusCode = 404;
    response.setHeader('Cache-Control', 'no-store');
    response.end();
    return;
  }
  next();
}

const privatePathGuard = {
  name: 'prostaffino-private-paths',
  configureServer(server) { server.middlewares.use(rejectPrivatePaths) },
  configurePreviewServer(server) { server.middlewares.use(rejectPrivatePaths) },
}

export default defineConfig(({ mode }) => ({
  plugins: [privatePathGuard, react()],
  server: {
    ...localOrigin,
    headers: securityHeaders,
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/backend/**'],
    },
    proxy: apiProxy,
  },
  preview: {
    ...(mode === 'staging-loopback' ? stagingOrigin : localOrigin),
    proxy: mode === 'staging-loopback' ? stagingApiProxy : apiProxy,
    headers: {
      ...securityHeaders,
      // The built site uses style attributes for layout and animation, plus the existing fonts and TOTP QR image.
      'Content-Security-Policy': [
        "default-src 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "script-src 'self' https://challenges.cloudflare.com",
        "frame-src https://challenges.cloudflare.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
      ].join('; '),
    },
  },
}))
