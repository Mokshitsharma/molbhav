import { createHash } from "node:crypto";
import { z } from "zod";
import { keepDeal } from "@/lib/server/calls";
import { fail } from "@/lib/server/http";
import { allow } from "@/lib/server/rate-limit";
import { SESSION_TTL, type Session } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";
import { takeTurn } from "@/lib/server/turn";

export const maxDuration = 30;

const body = z.object({ deal_token: z.string().min(1).max(12_000), buyer_words: z.string().trim().min(1).max(300) });

/**
 * Called by the Voice Agent in the middle of a call. The agent only speaks the
 * line it gets back; the engine sets the price. All calls arrive from Sarvam's
 * servers, so the limit is per deal state, not per address.
 */
export async function POST(req: Request) {
  if (!allow("call-turn:all", 300, 60_000)) return fail("rate_limited");
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request");
  const { deal_token, buyer_words } = parsed.data;
  if (!allow(`call-turn:${createHash("sha256").update(deal_token).digest("base64url")}`, 4, 60_000)) return fail("rate_limited");
  const session = open<Session>("deal", deal_token);
  if (!session) return fail("expired");
  if (session.deal.status !== "open") return fail("bad_request");
  const { next, reply } = await takeTurn(session, buyer_words, null, async (_step, run) => run());
  const token = seal("deal", next, SESSION_TTL);
  if (next.call) await keepDeal(next.call, token);
  return Response.json({ reply, token, over: next.deal.status !== "open" });
}
