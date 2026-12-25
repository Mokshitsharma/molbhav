import { makeChallenge, played } from "@/lib/engine/challenge";
import { parseAmounts } from "@/lib/engine/numbers";
import { scoreDeal } from "@/lib/engine/score";
import { inScript, isRegional } from "@/lib/engine/languages";
import { fromEnglish } from "@/lib/sarvam/translate";
import { betterLine } from "@/lib/sarvam/chat";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { CHALLENGE_TTL, type Session } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

/** Score in code first; Sarvam 105B may only reword the suggested line. */
export async function POST(req: Request) {
  if (limited(req, "coach", 10, 100)) return fail("rate_limited");
  const { token } = (await req.json().catch(() => ({}))) as { token?: unknown };
  const session = typeof token === "string" ? open<Session>("deal", token) : null;
  if (!session) return fail("expired");
  if (session.deal.status === "open") return fail("bad_request");

  const card = scoreDeal(session.deal, session.turns, session.lang);
  let lineBy: "model" | "template" = "template";
  try {
    const said = await betterLine(card, session);
    const amounts = parseAmounts(said, { strict: true });
    const priceOk = card.betterOffer === null ? amounts.length === 0 : amounts.length > 0 && amounts.every((a) => a.value === card.betterOffer);
    if (said && inScript(said, session.lang) && said.length <= 160 && priceOk) {
      card.betterLine = said;
      lineBy = "model";
    }
  } catch (e) {
    sarvamFailure("coach", e);
  }
  if (lineBy === "template" && isRegional(session.lang)) {
    card.betterLine = await fromEnglish(card.betterLine, session.lang).catch(() => card.betterLine);
  }
  const replay = session.replay === true;
  const challenge = replay ? null : seal("challenge", makeChallenge(session.deal, played(card)), CHALLENGE_TTL);
  return Response.json({ card, lineBy, challenge, replay });
}
