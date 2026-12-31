import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.112.2";

// Read-only founder inbox for website requests. ftn-owner-control decides who may read it: the
// approved Google identity, a live session and an enrolled device. This function never writes.
const ORIGINS = new Set(["https://ftnplatform.org", "https://www.ftnplatform.org"]);
const COLUMNS = "transaction_id,created_at,tool_id,transaction_type,founder_status,client_email,creator_name,work_title,country,payload";
const LIMIT = 100;

function reply(origin: string, body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": ORIGINS.has(origin) ? origin : "https://ftnplatform.org",
      "access-control-allow-headers": "authorization,apikey,content-type,x-ftn-device-credential",
      "access-control-allow-methods": "POST,OPTIONS",
      "cache-control": "no-store",
      "vary": "Origin",
    },
  });
}

async function founderAllowed(req: Request, url: string) {
  const authorization = req.headers.get("authorization") || "";
  const device = req.headers.get("x-ftn-device-credential") || "";
  if (!authorization || !device) return false;
  try {
    const response = await fetch(`${url}/functions/v1/ftn-owner-control`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "apikey": req.headers.get("apikey") || "",
        "x-ftn-device-credential": device,
        authorization,
      },
      body: JSON.stringify({ action: "authorize" }),
      signal: AbortSignal.timeout(10000),
    });
    return response.ok && (await response.json())?.allowed === true;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return reply(origin, null, 204);
  if (req.method !== "POST" || !ORIGINS.has(origin)) return reply(origin, { allowed: false, error: "Not allowed" }, 403);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !service) return reply(origin, { allowed: false, error: "Request inbox unavailable" }, 503);
  if (!await founderAllowed(req, url)) return reply(origin, { allowed: false, error: "Founder authorization required" }, 403);

  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, count, error } = await db.from("ftn_platform_transactions")
    .select(COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    console.error("Request inbox could not be read", error.code);
    return reply(origin, { allowed: true, error: "Requests could not be loaded" }, 500);
  }
  return reply(origin, { allowed: true, total: count ?? data.length, requests: data });
});
