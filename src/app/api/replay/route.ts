import { publicView } from "@/lib/engine/engine";
import { scoreDeal } from "@/lib/engine/score";
import { finalFacts } from "@/lib/engine/bluff";
import { fail, limited } from "@/lib/server/http";
import { SESSION_TTL, SPEECH_TTL, type Session, type SpeechTicket } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

const read = (t: unknown) => (typeof t === "string" ? open<Session>("deal", t) : null);

/**
 * Goes back to a bluff the buyer missed, just before they answered it. The browser kept that turn's
 * encrypted token, so the floor, seed and history are the same and none of them is readable.
 * Only a finished deal may be replayed, and only at its own missed bluffs.
 */
export async function POST(req: Request) {
  if (limited(req, "replay", 10, 100)) return fail("rate_limited");
  const sent = (await req.json().catch(() => null)) as { result?: unknown; moment?: unknown } | null;
  const done = read(sent?.result);
  const then = read(sent?.moment);
  if (!done || !then) return fail("expired");

  const said = then.deal.claims.at(-1);
  const missed = done.deal.status !== "open" && said !== undefined && done.call !== undefined && done.call === then.call
    && then.deal.status === "open" && finalFacts(then.deal) !== null
    && done.deal.claims.some((c) => c.round === said.round && c.price === said.price)
    && scoreDeal(done.deal, done.turns, done.lang).claims.some((c) => c.bluff && !c.caught && c.price === said.price);
  const last = then.recent.at(-1);
  if (!missed || last?.who !== "shopkeeper") return fail("bad_request");

  const session: Session = { ...then, replay: true };
  const ticket: SpeechTicket = { text: last.text, keeper: then.deal.shopkeeperId, lang: then.lang };
  return Response.json({
    token: seal("deal", session, SESSION_TTL),
    speech: seal("speech", ticket, SPEECH_TTL),
    reply: last.text,
    view: publicView(then.deal),
  });
}
