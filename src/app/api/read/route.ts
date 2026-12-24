import { hint } from "@/lib/engine/coach";
import { justSaidFinal, readSeller, visibleState } from "@/lib/sarvam/prism";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import type { Session } from "@/lib/server/session";
import { open } from "@/lib/server/token";

/** Runs beside speech playback, so the bluff meter adds no delay to the reply. */
export async function POST(req: Request) {
  if (limited(req, "read", 30, 400)) return fail("rate_limited");
  const { token } = (await req.json().catch(() => ({}))) as { token?: unknown };
  const session = typeof token === "string" ? open<Session>("deal", token) : null;
  if (!session) return fail("expired");
  if (session.deal.status !== "open") return fail("bad_request");
  const t0 = performance.now();
  try {
    const reading = await readSeller(visibleState(session), justSaidFinal(session));
    return Response.json({ ...reading, hint: hint(session.deal, reading.bluff), ms: Math.round(performance.now() - t0) });
  } catch (e) {
    sarvamFailure("prism", e);
    return Response.json({ bluff: null, tactic: null, tacticP: null, hint: hint(session.deal, null), ms: null });
  }
}
