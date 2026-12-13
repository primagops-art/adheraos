import { createHmac, timingSafeEqual } from 'node:crypto';

const SESSION_COOKIE = '__Host-adhera-preview';
const ATTEMPT_COOKIE = '__Host-adhera-prelaunch-attempts';
const SESSION_CONTEXT = 'adhera-prelaunch/session/v1:';
const ATTEMPT_CONTEXT = 'adhera-prelaunch/attempts/v1:';
const SESSION_TTL_SECONDS = 12 * 60 * 60;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_BLOCK_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

const rateBuckets = globalThis.__adheraPrelaunchRateBuckets ?? new Map();
globalThis.__adheraPrelaunchRateBuckets = rateBuckets;

function hmacHex(secret, value) {
  return createHmac('sha256', secret).update(value).digest('hex');
}

function safeHexEqual(left, right) {
  if (!/^[a-f0-9]{64}$/.test(left || '') || !/^[a-f0-9]{64}$/.test(right || '')) return false;
  return timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}

function passwordMatches(secret, password) {
  const candidate = hmacHex(secret, `password:${password}`);
  const expected = hmacHex(secret, `password:${secret}`);
  return safeHexEqual(candidate, expected);
}

function parseCookies(header = '') {
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separator = part.indexOf('=');
        return separator < 0 ? [part, ''] : [part.slice(0, separator), part.slice(separator + 1)];
      }),
  );
}

function parseAttemptToken(secret, token, now) {
  const [version, windowStart, failures, blockedUntil, signature] = String(token || '').split('.');
  const unsigned = `${version}.${windowStart}.${failures}.${blockedUntil}`;
  const valid = version === 'v1'
    && /^\d{13}$/.test(windowStart || '')
    && /^\d+$/.test(failures || '')
    && /^\d{1,13}$/.test(blockedUntil || '')
    && safeHexEqual(signature, hmacHex(secret, ATTEMPT_CONTEXT + unsigned));

  if (!valid) return null;

  const state = {
    windowStart: Number(windowStart),
    failures: Math.min(Number(failures), MAX_FAILURES),
    blockedUntil: Number(blockedUntil),
  };

  if (now - state.windowStart > RATE_WINDOW_MS && state.blockedUntil <= now) return null;
  return state;
}

function serializeAttemptToken(secret, state) {
  const unsigned = `v1.${state.windowStart}.${state.failures}.${state.blockedUntil}`;
  return `${unsigned}.${hmacHex(secret, ATTEMPT_CONTEXT + unsigned)}`;
}

function clientKey(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || String(req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown');
  const agent = String(req.headers['user-agent'] || 'unknown').slice(0, 160);
  return hmacHex('adhera-prelaunch-rate-key', `${ip}|${agent}`);
}

function freshAttemptState(now) {
  return { windowStart: now, failures: 0, blockedUntil: 0 };
}

function currentAttemptState(req, secret, now) {
  const key = clientKey(req);
  const cookieState = parseAttemptToken(secret, parseCookies(req.headers.cookie)[ATTEMPT_COOKIE], now);
  const memoryState = rateBuckets.get(key);
  const state = freshAttemptState(now);

  for (const candidate of [cookieState, memoryState]) {
    if (!candidate) continue;
    if (now - candidate.windowStart <= RATE_WINDOW_MS) {
      state.windowStart = Math.min(state.windowStart, candidate.windowStart);
      state.failures = Math.max(state.failures, candidate.failures);
    }
    state.blockedUntil = Math.max(state.blockedUntil, candidate.blockedUntil || 0);
  }

  if (now - state.windowStart > RATE_WINDOW_MS && state.blockedUntil <= now) {
    Object.assign(state, freshAttemptState(now));
  }

  return { key, state };
}

function recordFailure(key, state, now) {
  if (now - state.windowStart > RATE_WINDOW_MS) Object.assign(state, freshAttemptState(now));
  state.failures += 1;
  if (state.failures >= MAX_FAILURES) state.blockedUntil = now + RATE_BLOCK_MS;
  rateBuckets.set(key, { ...state });

  if (rateBuckets.size > 2500) {
    for (const [bucketKey, bucket] of rateBuckets) {
      if (bucket.blockedUntil <= now && now - bucket.windowStart > RATE_WINDOW_MS) rateBuckets.delete(bucketKey);
    }
  }
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();

  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

function setBaseHeaders(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Surrogate-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Vary', 'Origin');
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.end(JSON.stringify(body));
}

function sessionCookie(secret, now) {
  const expires = String(now + SESSION_TTL_SECONDS * 1000);
  const signature = hmacHex(secret, SESSION_CONTEXT + expires);
  return `${SESSION_COOKIE}=v1.${expires}.${signature}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}; Priority=High`;
}

function attemptCookie(secret, state) {
  const token = serializeAttemptToken(secret, state);
  return `${ATTEMPT_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${Math.ceil(RATE_WINDOW_MS / 1000)}; Priority=High`;
}

function clearAttemptCookie() {
  return `${ATTEMPT_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0; Priority=High`;
}

export default async function handler(req, res) {
  setBaseHeaders(res);
  res.setHeader('Allow', 'POST');

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
    return;
  }

  if (!sameOrigin(req)) {
    sendJson(res, 403, { ok: false, error: 'forbidden' });
    return;
  }

  const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    sendJson(res, 415, { ok: false, error: 'unsupported_media_type' });
    return;
  }

  const secret = process.env.PRELAUNCH_PASSWORD;
  if (!secret) {
    sendJson(res, 503, { ok: false, error: 'unavailable' });
    return;
  }

  const now = Date.now();
  const { key, state } = currentAttemptState(req, secret, now);

  if (state.blockedUntil > now) {
    const retryAfter = Math.max(1, Math.ceil((state.blockedUntil - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    res.setHeader('Set-Cookie', attemptCookie(secret, state));
    sendJson(res, 429, { ok: false, error: 'rate_limited', retryAfter });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }

  const password = body?.password;
  const validPassword = typeof password === 'string'
    && password.length > 0
    && password.length <= 1024
    && passwordMatches(secret, password);

  if (!validPassword) {
    recordFailure(key, state, now);
    res.setHeader('Set-Cookie', attemptCookie(secret, state));

    if (state.blockedUntil > now) {
      const retryAfter = Math.max(1, Math.ceil((state.blockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      sendJson(res, 429, { ok: false, error: 'rate_limited', retryAfter });
    } else {
      sendJson(res, 401, { ok: false, error: 'unauthorized' });
    }
    return;
  }

  rateBuckets.delete(key);
  res.setHeader('Set-Cookie', [sessionCookie(secret, now), clearAttemptCookie()]);
  sendJson(res, 200, { ok: true, expiresIn: SESSION_TTL_SECONDS });
}
