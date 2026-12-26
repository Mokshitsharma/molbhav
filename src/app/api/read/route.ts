import { finalFacts } from "@/lib/engine/bluff";
import { hint } from "@/lib/engine/coach";
import { isRegional } from "@/lib/engine/languages";
import { fromEnglish } from "@/lib/sarvam/translate";
import { readSeller, visibleState } from "@/lib/sarvam/prism";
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
  const advise = async (bluff: number | null) => {
    const h = hint(session.deal, bluff, session.lang);
    if (!isRegional(session.lang)) return h;
    return { ...h, line: await fromEnglish(h.line, session.lang).catch((e) => { sarvamFailure("translate", e); return h.line; }) };
  };
  const t0 = performance.now();
  try {
    const reading = await readSeller(visibleState(session), finalFacts(session.deal));
    const ms = Math.round(performance.now() - t0);
    return Response.json({ ...reading, hint: await advise(reading.bluff), ms });
  } catch (e) {
    sarvamFailure("prism", e);
    return Response.json({ bluff: null, tactic: null, tacticP: null, hint: await advise(null), ms: null });
  }
}
