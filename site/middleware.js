import { next, rewrite } from '@vercel/functions';

const SESSION_COOKIE = '__Host-adhera-preview';
const SESSION_CONTEXT = 'adhera-prelaunch/session/v1:';
const PUBLIC_PATHS = new Set([
  '/em-breve',
  '/em-breve.html',
  '/em-breve.css',
  '/em-breve.js',
  '/adhera-symbol.png',
  '/api/prelaunch-login',
]);

export const config = { matcher: '/:path*' };

function parseCookie(header, name) {
  const prefix = `${name}=`;
  for (const part of String(header || '').split(';')) {
    const cookie = part.trim();
    if (cookie.startsWith(prefix)) return cookie.slice(prefix.length);
  }
  return '';
}

function hexToBytes(value) {
  if (!/^[a-f0-9]{64}$/.test(value || '')) return null;
  return Uint8Array.from(value.match(/../g), (pair) => Number.parseInt(pair, 16));
}

async function validSession(secret, token, now = Date.now()) {
  const [version, expires, signature] = String(token || '').split('.');
  if (version !== 'v1' || !/^\d{13}$/.test(expires || '') || Number(expires) <= now) return false;

  const signatureBytes = hexToBytes(signature);
  if (!signatureBytes) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  return crypto.subtle.verify(
    'HMAC',
    key,
    signatureBytes,
    encoder.encode(SESSION_CONTEXT + expires),
  );
}

function applyNoStoreHeaders(response) {
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('CDN-Cache-Control', 'no-store');
  response.headers.set('Surrogate-Control', 'no-store');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');
  response.headers.set('Vary', 'Cookie');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
}

function applyPublicHeaders(response) {
  applyNoStoreHeaders(response);
  response.headers.set('Content-Security-Policy', "default-src 'self'; base-uri 'none'; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self'; upgrade-insecure-requests");
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return response;
}

function clearInvalidSession(response, token) {
  if (token) {
    response.headers.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0; Priority=High`);
  }
  return response;
}

export default async function middleware(request) {
  if (process.env.PRELAUNCH_ENABLED !== 'true') return next();

  const url = new URL(request.url);
  const path = url.pathname;
  const secret = process.env.PRELAUNCH_PASSWORD;
  const token = parseCookie(request.headers.get('cookie'), SESSION_COOKIE);

  if (PUBLIC_PATHS.has(path)) {
    const response = next();
    return path === '/api/prelaunch-login' ? applyNoStoreHeaders(response) : applyPublicHeaders(response);
  }

  if (secret && await validSession(secret, token)) {
    return applyNoStoreHeaders(next());
  }

  if ((request.method !== 'GET' && request.method !== 'HEAD') || path.startsWith('/api/')) {
    return clearInvalidSession(new Response('Restricted', {
      status: 403,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    }), token);
  }

  const response = applyPublicHeaders(rewrite(new URL('/em-breve', url)));
  return clearInvalidSession(response, token);
}
