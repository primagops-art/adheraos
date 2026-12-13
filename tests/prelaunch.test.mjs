import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';

import loginHandler from '../site/api/prelaunch-login.js';
import middleware from '../site/middleware.js';

const PASSWORD = 'controlled-test-password-with-entropy';
const SESSION_COOKIE = '__Host-adhera-preview';
const SESSION_CONTEXT = 'adhera-prelaunch/session/v1:';

function mockResponse() {
  const headers = new Map();

  return {
    statusCode: 200,
    body: '',
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    getHeader(name) {
      return headers.get(name.toLowerCase());
    },
    end(value = '') {
      this.body = value;
    },
  };
}

function loginRequest({
  password = PASSWORD,
  method = 'POST',
  cookie = '',
  ip = '203.0.113.10',
  origin = 'https://adheraos.com',
  host = 'adheraos.com',
  contentType = 'application/json',
} = {}) {
  return {
    method,
    body: { password },
    headers: {
      'content-type': contentType,
      'x-forwarded-for': ip,
      'user-agent': 'Adhera automated test',
      cookie,
      origin,
      host,
    },
    socket: {},
  };
}

async function callLogin(options) {
  const req = loginRequest(options);
  const res = mockResponse();
  await loginHandler(req, res);
  return { req, res, json: JSON.parse(res.body) };
}

function extractCookie(setCookie, name) {
  const values = Array.isArray(setCookie) ? setCookie : [setCookie];
  const match = values.find((value) => value.startsWith(`${name}=`));
  return match?.split(';', 1)[0] ?? '';
}

function signedSession(secret, expires = Date.now() + 60_000) {
  const signature = createHmac('sha256', secret)
    .update(SESSION_CONTEXT + expires)
    .digest('hex');
  return `${SESSION_COOKIE}=v1.${expires}.${signature}`;
}

test.beforeEach(() => {
  process.env.PRELAUNCH_ENABLED = 'true';
  process.env.PRELAUNCH_PASSWORD = PASSWORD;
});

test('login endpoint rejects unsupported methods and cross-origin requests', async () => {
  const method = await callLogin({ method: 'GET', ip: '203.0.113.11' });
  assert.equal(method.res.statusCode, 405);
  assert.equal(method.res.getHeader('allow'), 'POST');

  const crossOrigin = await callLogin({ origin: 'https://example.com', ip: '203.0.113.12' });
  assert.equal(crossOrigin.res.statusCode, 403);
  assert.equal(crossOrigin.json.error, 'forbidden');
});

test('wrong password is rejected without caching and stores a signed attempt cookie', async () => {
  const { res, json } = await callLogin({ password: 'incorrect', ip: '203.0.113.13' });

  assert.equal(res.statusCode, 401);
  assert.equal(json.error, 'unauthorized');
  assert.match(res.getHeader('cache-control'), /no-store/);
  assert.match(res.getHeader('set-cookie'), /^__Host-adhera-prelaunch-attempts=/);
  assert.match(res.getHeader('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  assert.doesNotMatch(res.getHeader('set-cookie'), /__Host-adhera-preview=/);
});

test('five failed attempts trigger a temporary rate limit', async () => {
  let cookie = '';
  let response;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    response = await callLogin({
      password: 'incorrect',
      cookie,
      ip: '203.0.113.14',
    });
    cookie = extractCookie(response.res.getHeader('set-cookie'), '__Host-adhera-prelaunch-attempts');
  }

  assert.equal(response.res.statusCode, 429);
  assert.equal(response.json.error, 'rate_limited');
  assert.ok(Number(response.res.getHeader('retry-after')) > 0);

  const blocked = await callLogin({ cookie, ip: '203.0.113.14' });
  assert.equal(blocked.res.statusCode, 429);
});

test('controlled valid login issues hardened session cookie', async () => {
  const { res, json } = await callLogin({ ip: '203.0.113.15' });
  const setCookie = res.getHeader('set-cookie');

  assert.equal(res.statusCode, 200);
  assert.equal(json.ok, true);
  assert.equal(json.expiresIn, 43_200);
  assert.ok(Array.isArray(setCookie));
  assert.match(setCookie[0], /^__Host-adhera-preview=v1\./);
  assert.match(setCookie[0], /Path=\/; HttpOnly; Secure; SameSite=Strict/);
  assert.match(setCookie[0], /Max-Age=43200/);
});

test('anonymous page requests are rewritten and direct APIs are blocked', async () => {
  const page = await middleware(new Request('https://adheraos.com/diagnostico'));
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-middleware-rewrite'), 'https://adheraos.com/em-breve');
  assert.match(page.headers.get('cache-control'), /no-store/);
  assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');

  const api = await middleware(new Request('https://adheraos.com/api/private-data'));
  assert.equal(api.status, 403);
  assert.equal(await api.text(), 'Restricted');
});

test('signed session preserves access across refreshes', async () => {
  const cookie = signedSession(PASSWORD);
  const headers = { cookie };

  const initial = await middleware(new Request('https://adheraos.com/', { headers }));
  const refresh = await middleware(new Request('https://adheraos.com/diagnostico', { headers }));

  assert.equal(initial.headers.get('x-middleware-next'), '1');
  assert.equal(refresh.headers.get('x-middleware-next'), '1');
  assert.equal(initial.headers.get('x-middleware-rewrite'), null);
  assert.equal(refresh.headers.get('x-middleware-rewrite'), null);
});

test('invalid sessions are cleared and the restriction is reversible', async () => {
  const invalid = await middleware(new Request('https://adheraos.com/portal', {
    headers: { cookie: `${SESSION_COOKIE}=v1.9999999999999.invalid` },
  }));
  assert.match(invalid.headers.get('set-cookie'), new RegExp(`^${SESSION_COOKIE}=;`));
  assert.ok(invalid.headers.get('x-middleware-rewrite'));

  process.env.PRELAUNCH_ENABLED = 'false';
  const disabled = await middleware(new Request('https://adheraos.com/diagnostico'));
  assert.equal(disabled.headers.get('x-middleware-next'), '1');
  assert.equal(disabled.headers.get('x-middleware-rewrite'), null);
});
