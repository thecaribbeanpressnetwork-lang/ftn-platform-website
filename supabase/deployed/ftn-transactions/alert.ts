// Internal "new request" alert to FTN's own mailbox. It never emails the person who submitted.
// Names, email addresses and messages stay in the database: only codes and dates are sent to
// the email provider.
const DEFAULT_ALERT_TO = "facethenationtt@gmail.com";
// Resend's shared sender only delivers to the Resend account owner's own address.
const DEFAULT_ALERT_FROM = "FTN Requests <onboarding@resend.dev>";
const REQUESTS_URL = "https://supabase.com/dashboard/project/jshmidfpqrajxtukzges/editor";

export type AlertResult = "sent" | "not-configured" | "failed";
type Env = (name: string) => string | undefined;

const code = (value: unknown) =>
  typeof value === "string" && /^[a-z0-9][a-z0-9_-]{0,59}$/i.test(value) ? value : "";
const day = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";

export function alertMessage(record: Record<string, any>) {
  const type = code(record.transaction_type) || code(record.tool_id) || "request";
  const payload = record.payload && typeof record.payload === "object" ? record.payload : {};
  const offer = code(payload.offer);
  const needed = day(payload.neededBy);
  return {
    subject: `New FTN request: ${type}${offer ? ` (${offer})` : ""}`,
    text: [
      `Reference: ${record.transaction_id}`,
      `Type: ${type}`,
      ...(offer ? [`Package: ${offer}`] : []),
      ...(needed ? [`Needed by: ${needed}`] : []),
      "",
      "Contact details and the message are in the ftn_platform_transactions table:",
      REQUESTS_URL,
      "",
      "Nobody has replied to this person yet. This alert is internal and nothing was sent to them.",
    ].join("\n"),
  };
}

export async function sendRequestAlert(
  record: Record<string, any>,
  env: Env = (name) => Deno.env.get(name),
  send: typeof fetch = fetch,
): Promise<AlertResult> {
  const key = env("FTN_TRANSACTION_ALERT_RESEND_API_KEY");
  if (!key) return "not-configured";
  try {
    const response = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": String(record.transaction_id),
      },
      body: JSON.stringify({
        from: env("FTN_TRANSACTION_ALERT_FROM") || DEFAULT_ALERT_FROM,
        to: [env("FTN_TRANSACTION_ALERT_TO") || DEFAULT_ALERT_TO],
        ...alertMessage(record),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return "sent";
    console.error(`Request alert failed for ${record.transaction_id} (${response.status})`);
  } catch (error) {
    console.error(`Request alert failed for ${record.transaction_id}`, error instanceof Error ? error.name : "unknown");
  }
  return "failed";
}
