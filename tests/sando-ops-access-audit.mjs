import assert from 'node:assert/strict';
import { onRequest } from '../functions/sando/ops/[[path]].js';

const host = 'https://ftnplatform.org';
const base = '/sando/ops/';
const email = 'authorized@example.test';
const env = {
  SANDO_OPS_SESSION_KEY: 'ae'.repeat(32),
  SANDO_OPS_EMAILS: email,
  ASSETS: {
    async fetch(url) {
      if (url.pathname === '/config/public-runtime.json') {
        return Response.json({ supabase: { url: 'https://project.supabase.co', publishableKey: 'test-key' } });
      }
      assert(url.pathname.startsWith('/docs/sando-connect/private-dashboard/'));
      return new Response('private dashboard test fixture');
    },
  },
};
const request = (asset = '', options = {}, customEnv = env, requestOrigin = host) =>
  onRequest({ request: new Request(requestOrigin + base + asset, options), env: customEnv });
const token = 'Bearer ' + 'a'.repeat(60);
const post = (origin = host) => ({ method: 'POST', headers: { Origin: origin, Authorization: token } });

assert.equal((await request('', {}, {})).status, 404);
assert.equal((await request('', {}, env, 'https://staging.example.test')).status, 404);
assert.match(await (await request()).text(), /Continue to dashboard/);
assert.equal((await request('sando-demo.js')).status, 404);
assert.equal((await request('session', post('https://other.example.test'))).status, 403);

let user = { id: 'authenticated-user', email, email_confirmed_at: '2026-12-11' };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  assert.match(url, /^https:\/\/[^/]+\.supabase\.co\/auth\/v1\/user$/);
  assert.equal(options.headers.Authorization, token);
  return Response.json(user);
};
try {
  user.email = 'outsider@example.test';
  assert.equal((await request('session', post())).status, 403);
  user.email = email;
  user.email_confirmed_at = null;
  assert.equal((await request('session', post())).status, 403);
  user.email_confirmed_at = '2026-12-11';

  const signIn = await request('session', post());
  assert.equal(signIn.status, 204);
  const cookie = signIn.headers.get('Set-Cookie');
  assert.match(cookie, /Path=\/sando\/ops\/; Max-Age=900; Secure; HttpOnly; SameSite=Strict/);
  const auth = { headers: { Cookie: cookie.split(';')[0] } };
  const privatePage = await request('', auth);
  assert.equal(await privatePage.text(), 'private dashboard test fixture');
  assert.match(privatePage.headers.get('Cache-Control'), /no-store/);
  assert.equal((await request('sando-demo.js', auth)).status, 200);
  assert.equal((await request('other-file.js', auth)).status, 404);
  assert.equal((await request('sando-demo.js', { headers: { Cookie: auth.headers.Cookie + '0' } })).status, 404);
  assert.equal((await request('sando-demo.js', auth, { ...env, SANDO_OPS_EMAILS: 'replacement@example.test' })).status, 404);
  const signOut = await request('logout', post());
  assert.equal(signOut.status, 303);
  assert.match(signOut.headers.get('Set-Cookie'), /Max-Age=0/);
} finally {
  globalThis.fetch = realFetch;
}
console.log('Sando Ops access checks passed. Only verified allowlisted identities can receive a private session.');
