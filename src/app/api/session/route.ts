import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { createDeal, MAX_PRICE, MIN_PRICE, publicView } from "@/lib/engine/engine";
import { LANGUAGES, openingLine } from "@/lib/engine/reply";
import { fail, limited } from "@/lib/server/http";
import { SESSION_TTL, SPEECH_TTL, type Session, type SpeechTicket } from "@/lib/server/session";
import { seal } from "@/lib/server/token";

const body = z
  .object({
    item: z.string().trim().min(1).max(80),
    askingPrice: z.number().int().min(MIN_PRICE).max(MAX_PRICE),
    targetPrice: z.number().int().min(1),
    shopkeeperId: z.enum(["friendly", "stubborn", "fast"]),
    lang: z.enum(LANGUAGES),
  })
  .refine((b) => b.targetPrice < b.askingPrice);

export async function POST(req: Request) {
  if (limited(req, "session", 10, 100)) return fail("rate_limited");
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request");
  const { lang, ...input } = parsed.data;

  const deal = createDeal({ ...input, random: randomInt(0, 1_000_000) / 1_000_000 });
  const reply = openingLine(deal.shopkeeperId, deal.askingPrice, lang);
  const session: Session = { deal, lang, recent: [{ who: "shopkeeper", text: reply }], turns: [], call: randomUUID() };
  const ticket: SpeechTicket = { text: reply, keeper: deal.shopkeeperId, lang };
  return Response.json({
    token: seal("deal", session, SESSION_TTL),
    speech: seal("speech", ticket, SPEECH_TTL),
    reply,
    view: publicView(deal),
  });
}
