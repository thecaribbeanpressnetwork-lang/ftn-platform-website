// Runs the real handler with Turnstile, the database and the email provider faked at the network edge.
// deno test --allow-env --allow-net supabase/functions/ftn-transactions/index.test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

let handler: (req: Request) => Promise<Response>;
(Deno as any).serve = (fn: typeof handler) => { handler = fn; };
for (const [k, v] of Object.entries({
  TURNSTILE_SECRET_KEY: "test", SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "test",
})) Deno.env.set(k, v);
for (const k of ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "FTN_TRANSACTION_ALERT_TO", "FTN_TRANSACTION_ALERT_FROM"]) Deno.env.delete(k);
await import("./index.ts");

type World = { key?: boolean; mail?: () => Response | Promise<Response>; human?: boolean; insert?: number; recent?: number };
async function submit(world: World) {
  const log = { saved: [] as any[], mail: [] as any[] };
  if (world.key) Deno.env.set("FTN_TRANSACTION_ALERT_RESEND_API_KEY", "re_test"); else Deno.env.delete("FTN_TRANSACTION_ALERT_RESEND_API_KEY");
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: any, init: any = {}) => {
    const url = String(input?.url ?? input);
    if (url.includes("siteverify")) return Response.json({ success: world.human !== false, hostname: "ftnplatform.org", action: "ftn_transaction" });
    if (url.startsWith("https://db.test")) {
      if (init.method === "HEAD") return new Response(null, { headers: { "content-range": `*/${world.recent ?? 0}` } });
      if (init.method === "POST" && (world.insert ?? 201) < 300) log.saved.push(JSON.parse(init.body));
      return new Response(world.insert && world.insert >= 300 ? '{"message":"down"}' : null, { status: world.insert ?? 201 });
    }
    if (url === "https://api.resend.com/emails") {
      log.mail.push({ ...JSON.parse(init.body), headers: init.headers });
      return world.mail ? await world.mail() : Response.json({ id: "mail-1" });
    }
    throw new Error(`Unexpected request to ${url}`);
  }) as typeof fetch;
  try {
    const response = await handler(new Request("https://fn.test", {
      method: "POST", headers: { origin: "https://ftnplatform.org", "content-type": "application/json" },
      body: JSON.stringify({
        client_email: "marcus@example.com", creator_name: "Marcus Private", work_title: "Custom song: Alana Secret", country: "Barbados",
        tool_id: "amari-commissions", transaction_type: "custom_song", authority_confirmed: true, turnstile_token: "t",
        payload: { offer: "carnival-pack", neededBy: "2027-02-01", brief: "Our private story", name: "Marcus Private" },
      }),
    }));
    return { status: response.status, body: await response.json(), ...log };
  } finally { globalThis.fetch = real; }
}

Deno.test("a saved request sends one internal alert without personal details", async () => {
  const r = await submit({ key: true });
  assertEquals([r.status, r.saved.length, r.mail.length], [201, 1, 1]);
  const mail = r.mail[0];
  assertEquals(mail.to, ["facethenationtt@gmail.com"]);
  assertEquals(mail.headers["Idempotency-Key"], r.body.transaction_id);
  for (const needed of [r.body.transaction_id, "carnival-pack", "2027-02-01"]) assert(mail.text.includes(needed), needed);
  for (const secret of ["marcus", "alana", "private", "barbados"]) assert(!JSON.stringify([mail.subject, mail.text]).toLowerCase().includes(secret), secret);
});

Deno.test("alert trouble never changes the customer's result", async () => {
  for (const mail of [() => new Response("no", { status: 403 }), () => { throw new TypeError("offline"); }]) {
    const r = await submit({ key: true, mail });
    assertEquals([r.status, r.body.ok, r.saved.length, r.mail.length], [201, true, 1, 1]);
  }
  const off = await submit({ key: false });
  assertEquals([off.status, off.saved.length, off.mail.length], [201, 1, 0]);
});

Deno.test("nothing is announced unless the request was really saved", async () => {
  for (const [world, status] of [[{ human: false }, 403], [{ insert: 500 }, 500], [{ recent: 5 }, 429]] as [World, number][]) {
    const r = await submit({ key: true, ...world });
    assertEquals([r.status, r.body.ok, r.mail.length], [status, false, 0]);
  }
});

Deno.test("free text in code fields is left out of the alert", async () => {
  const { alertMessage } = await import("./alert.ts");
  const m = alertMessage({ transaction_id: "FTN-1", transaction_type: "Call me\r\nBcc: a@b.c", tool_id: "contact", payload: { offer: "my name is Jo", neededBy: "soon" } });
  assertEquals(m.subject, "New FTN request: contact");
  assert(!/Jo|soon|Bcc/.test(m.text));
});
