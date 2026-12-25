import { fail, limited } from "@/lib/server/http";
import { allow } from "@/lib/server/rate-limit";
import type { Session } from "@/lib/server/session";
import { open } from "@/lib/server/token";

/** Names of the agent, not secrets. Starting a call still needs the key. */
const AGENT = "https://apps.sarvam.ai/api/app-runtime/orgs/01a2a72d-402c-7788-8585-1223a8cb7309/workspaces/01a2a72d-4032-789f-9b0f-ed2c390a7da3/apps/MolBhav-pra-9c4438c8-ac77/url?interaction_type=call";

/**
 * Sarvam's web SDK asks this address for a one-time call link, so the real key
 * never reaches the browser. The SDK's "key" is our sealed deal: no open deal,
 * no call. The path the SDK adds is ignored. Calls cost money per minute, so
 * the limits are tight.
 */
export async function GET(req: Request) {
  const key = process.env.SARVAM_VOICE_AGENTS_KEY;
  if (!key) return fail("not_configured");
  const session = open<Session>("deal", req.headers.get("x-api-key") ?? "");
  if (!session) return fail("expired");
  if (session.deal.status !== "open") return fail("bad_request");
  if (limited(req, "call", 2, 6) || !allow("call:all", 60, 86_400_000)) return fail("rate_limited");
  try {
    const res = await fetch(AGENT, { headers: { "X-API-Key": key }, signal: AbortSignal.timeout(8_000), cache: "no-store" });
    if (!res.ok) {
      console.error("[sarvam:call]", res.status);
      // A refused key shows as "upstream", a missing one as "not_configured".
      return fail(res.status === 402 ? "no_credits" : res.status === 429 ? "busy" : "upstream");
    }
    const { url, reference_id } = (await res.json()) as { url: string; reference_id: string };
    return Response.json({ url, reference_id }, { headers: { "cache-control": "no-store" } });
  } catch {
    return fail("upstream");
  }
}
