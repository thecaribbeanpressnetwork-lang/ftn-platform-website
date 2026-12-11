import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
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
assert.match(await (await request()).text(), /id="ops-mayor-preview"[^>]* hidden/);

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

const previewToken = randomBytes(32).toString('hex');
const previewHash = createHash('sha256').update(previewToken).digest('hex');
const now = Math.floor(Date.now() / 1000);
const preview = { ...env, SANDO_OPS_MAYOR_PREVIEW: `${now + 60}.${previewHash}` };
const previewRequest = (value, requestOrigin = host) => ({
  method: 'POST', headers: { Origin: requestOrigin, Authorization: 'Bearer ' + value },
});
assert.equal((await request('mayor-preview', previewRequest(previewToken))).status, 403);
assert.equal((await request('mayor-preview', previewRequest('f'.repeat(64)), preview)).status, 403);
assert.equal((await request('mayor-preview', previewRequest(previewToken, 'https://other.example.test'), preview)).status, 403);
const entered = await request('mayor-preview', previewRequest(previewToken), preview);
assert.equal(entered.status, 204);
const cookie = entered.headers.get('Set-Cookie');
assert.match(cookie, /Max-Age=(?:59|60); Secure; HttpOnly; SameSite=Strict/);
const credentials = { headers: { Cookie: cookie.split(';')[0] } };
assert.equal((await request('sando-demo.js', credentials, preview)).status, 200);
assert.equal((await request('sando-demo.js', credentials)).status, 404);
const expired = { ...env, SANDO_OPS_MAYOR_PREVIEW: `${now - 60}.${previewHash}` };
assert.equal((await request('mayor-preview', previewRequest(previewToken), expired)).status, 403);
assert.equal((await request('sando-demo.js', credentials, expired)).status, 404);
console.log('Mayor preview checks passed. The link must be valid, unexpired, and used on the dashboard origin.');
