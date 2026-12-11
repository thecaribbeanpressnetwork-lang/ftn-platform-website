const origin = 'https://ftnplatform.org';
const base = '/sando/ops/';
const source = '/docs/sando-connect/private-dashboard/';
const sessionCookie = '__Secure-sando-ops';
const duration = 15 * 60;
const enc = new TextEncoder();
const assets = new Set([
  'sando-actions.js', 'sando-demo-core.js', 'sando-demo.css', 'sando-demo.js',
  'sando-representatives.js', 'sando-scenarios.js',
  'assets/brand/san-fernando-crest-clear.png', 'assets/brand/sando-emblem.css',
  'assets/icons/apple-touch-icon.png', 'assets/icons/sando-crest-16.png',
  'assets/icons/sando-crest-32.png',
]);
const privateHeaders = {
  'Cache-Control': 'private, no-store, no-transform',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
};

function reply(status, body = null, headers = {}) {
  return new Response(body, { status, headers: { ...privateHeaders, ...headers } });
}

function sessionHeader(value, age) {
  return { 'Set-Cookie': `${sessionCookie}=${value}; Path=${base}; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict` };
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function signingKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function identity(value) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
}

function previewConfig(env, now) {
  const match = /^(\d{10})\.([0-9a-f]{64})$/.exec(env.SANDO_OPS_MAYOR_PREVIEW || '');
  if (!match || Number(match[1]) <= now) return null;
  return { expiry: Number(match[1]), hash: match[2] };
}

async function issueSession(id, age, key, now) {
  const value = `${id}.${now + age}`;
  const signature = hex(await crypto.subtle.sign('HMAC', key, enc.encode(value)));
  return reply(204, null, sessionHeader(`${value}.${signature}`, age));
}

async function authRuntime(env) {
  const response = await env.ASSETS.fetch(new URL('/config/public-runtime.json', origin));
  if (!response.ok) throw new Error('FTN Auth configuration unavailable');
  const { supabase } = await response.json();
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(supabase?.url) || !supabase?.publishableKey) {
    throw new Error('FTN Auth configuration invalid');
  }
  return supabase;
}

async function signInPage(env) {
  let auth;
  try {
    auth = await authRuntime(env);
  } catch {
    return reply(503);
  }
  return reply(200, `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mayor's Operations Dashboard | Sign in</title>
<link rel="stylesheet" href="/sando/ops-signin.css?v=mayor-preview-1">
<script defer src="/js/ftn-auth.js"></script><script defer src="/sando/ops-signin.js?v=mayor-preview-1"></script>
<main><img src="/sando/connect/assets/brand/san-fernando-crest-clear.png" width="64" height="64" alt="San Fernando crest">
<h1>Mayor's Operations Dashboard</h1><p>Sign in with your authorized FTN Account email.</p>
<a href="/account/?return=%2Fsando%2Fops%2F">Sign in or switch account</a>
<button id="ops-continue" type="button">Continue to dashboard</button>
<button id="ops-mayor-preview" type="button" hidden>Mayor’s Test Access</button>
<p id="ops-status" role="status"></p></main></html>`, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'self'; img-src 'self'; script-src 'self' https://cdn.jsdelivr.net; connect-src 'self' " + auth.url + "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  });
}

async function createSession(request, permitted, key, env, now) {
  const authorization = request.headers.get('Authorization') || '';
  if (!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(authorization)) return reply(401);
  const auth = await authRuntime(env);
  const verified = await fetch(auth.url + '/auth/v1/user', {
    headers: { apikey: auth.publishableKey, Authorization: authorization },
    signal: AbortSignal.timeout(5000),
  });
  if (!verified.ok) return reply(verified.status === 401 || verified.status === 403 ? 401 : 503);
  const user = await verified.json();
  const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (!user.id || !user.email_confirmed_at || user.is_anonymous || !permitted.has(email)) return reply(403);
  return issueSession(await identity(email), duration, key, now);
}

async function createPreviewSession(request, preview, key, now) {
  const match = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '');
  if (!preview || !match || await identity(match[1]) !== preview.hash) return reply(403);
  const id = await identity('mayor-preview:' + preview.hash);
  return issueSession(id, Math.min(duration, preview.expiry - now), key, now);
}

async function sessionAllowed(request, permitted, preview, key, now) {
  const cookies = (request.headers.get('Cookie') || '').split(';').map((cookie) => cookie.trim());
  const cookie = cookies.filter((item) => item.startsWith(sessionCookie + '='));
  if (cookie.length !== 1) return false;
  const value = cookie[0].slice(sessionCookie.length + 1);
  const match = /^([0-9a-f]{64})\.(\d{10})\.([0-9a-f]{64})$/.exec(value);
  if (!match) return false;
  const [, id, expiry, signature] = match;
  if (Number(expiry) <= now || Number(expiry) > now + duration) return false;
  const signatureBytes = Uint8Array.from(signature.match(/../g), (pair) => Number.parseInt(pair, 16));
  if (!await crypto.subtle.verify('HMAC', key, signatureBytes, enc.encode(`${id}.${expiry}`))) return false;
  if (preview && Number(expiry) <= preview.expiry && await identity('mayor-preview:' + preview.hash) === id) return true;
  const identities = await Promise.all([...permitted].map(identity));
  return identities.includes(id);
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const secret = env.SANDO_OPS_SESSION_KEY || '';
  const permitted = new Set((env.SANDO_OPS_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean));
  if (url.origin !== origin || !/^[0-9a-f]{64}$/.test(secret) || !permitted.size) return reply(404);
  if (url.pathname === base.slice(0, -1) && request.method === 'GET') return reply(308, null, { Location: base });
  if (!url.pathname.startsWith(base)) return reply(404);
  const asset = url.pathname.slice(base.length);
  const now = Math.floor(Date.now() / 1000);
  const preview = previewConfig(env, now);
  if (request.method === 'POST' && (asset === 'session' || asset === 'logout' || asset === 'mayor-preview')) {
    if (request.headers.get('Origin') !== origin) return reply(403);
    if (asset === 'logout') return reply(303, null, { Location: base, ...sessionHeader('', 0) });
    try {
      const key = await signingKey(secret);
      if (asset === 'mayor-preview') return await createPreviewSession(request, preview, key, now);
      return await createSession(request, permitted, key, env, now);
    } catch {
      return reply(503);
    }
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return reply(405);
  if (asset && !assets.has(asset)) return reply(404);
  if (!await sessionAllowed(request, permitted, preview, await signingKey(secret), now)) return asset ? reply(404) : signInPage(env);
  const upstream = await env.ASSETS.fetch(new URL(source + asset, origin));
  if (!upstream.ok || upstream.redirected) return reply(404);
  const headers = new Headers(upstream.headers);
  for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value);
  headers.set('Vary', '*');
  return new Response(request.method === 'HEAD' ? null : upstream.body, { headers });
}
