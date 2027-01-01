// deno test --allow-env --allow-net supabase/functions/ftn-request-inbox/index.test.ts
import { assertEquals } from "jsr:@std/assert@1";

let handler: (req: Request) => Promise<Response>;
(Deno as any).serve = (fn: typeof handler) => { handler = fn; };
Deno.env.set("SUPABASE_URL", "https://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test");
await import("./index.ts");

const GOOD = { origin: "https://ftnplatform.org", authorization: "Bearer t", "x-ftn-device-credential": "device" };
async function call(headers: Record<string, string>, owner: () => Response, dbStatus = 200) {
  const calls: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: any, init: any = {}) => {
    const url = String(input?.url ?? input);
    if (url.endsWith("/functions/v1/ftn-owner-control")) { calls.push("owner"); return owner(); }
    calls.push(`db ${init.method || "GET"}`);
    return new Response(dbStatus === 200 ? '[{"transaction_id":"FTN-1"}]' : '{"code":"X","message":"private detail"}', {
      status: dbStatus, headers: { "content-type": "application/json", "content-range": "0-0/7" },
    });
  }) as typeof fetch;
  try {
    const r = await handler(new Request("https://fn.test", { method: "POST", headers, body: "{}" }));
    return { status: r.status, body: await r.json(), calls };
  } finally { globalThis.fetch = real; }
}

Deno.test("an approved founder device can read requests, and only read", async () => {
  const r = await call(GOOD, () => Response.json({ allowed: true }));
  assertEquals([r.status, r.body.total, r.body.requests.length], [200, 7, 1]);
  assertEquals(r.calls, ["owner", "db GET"]);
});

Deno.test("everyone else is refused before the database is touched", async () => {
  const { authorization: _a, ...noLogin } = GOOD;
  const { "x-ftn-device-credential": _d, ...noDevice } = GOOD;
  const ok = () => Response.json({ allowed: true });
  for (const [headers, owner] of [
    [noLogin, ok], [noDevice, ok], [{ ...GOOD, origin: "https://example.com" }, ok],
    [GOOD, () => Response.json({ allowed: false }, { status: 403 })],
    [GOOD, () => Response.json({ allowed: false })],
    [GOOD, () => new Response("down", { status: 500 })],
    [GOOD, () => { throw new TypeError("offline"); }],
  ] as [Record<string, string>, () => Response][]) {
    const r = await call(headers, owner);
    assertEquals([r.status, r.body.requests, r.calls.some((c) => c.startsWith("db"))], [403, undefined, false]);
  }
});

Deno.test("a database problem is reported without its details", async () => {
  const r = await call(GOOD, () => Response.json({ allowed: true }), 400);
  assertEquals([r.status, r.body], [500, { allowed: true, error: "Requests could not be loaded" }]);
});
