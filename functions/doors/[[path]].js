// FTN Platform — /doors/ route (2026-12-01, founder-approved). Once Upon a Door is an isolated
// application in its own Cloudflare Pages project (`once-upon-a-door`), with its own storage (D1)
// and its own server-side PayPal credentials. This Function only forwards /doors/* requests to that
// project, path unchanged, so assets, narration, APIs, payment callbacks, deep links, the app's
// service worker (scoped to /doors/) and its PWA manifest all keep working under ftnplatform.org.
// Nothing from the main FTN site is shared with it except the domain.
const UPSTREAM = 'https://once-upon-a-door.pages.dev';
export async function onRequest({ request }) {
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, UPSTREAM);
  const headers = new Headers(request.headers);
  headers.delete('host');
  const init = { method: request.method, headers, redirect: 'manual' };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = request.body;
  const res = await fetch(target, init);
  const out = new Response(res.body, res);
  const loc = out.headers.get('location');
  if (loc && loc.startsWith(UPSTREAM)) out.headers.set('location', loc.slice(UPSTREAM.length) || '/doors/');
  return out;
}
