import type { Offer } from "@/lib/engine/market";
import { findOffers } from "@/lib/sarvam/agents";
import { hasKey } from "@/lib/sarvam/client";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { allow } from "@/lib/server/rate-limit";

export const maxDuration = 30;

/** Shop prices do not change by the minute, and a search costs credits. */
const KEEP_MS = 6 * 3_600_000;
const MAX_KEPT = 200;
/** For everyone together, per server instance. */
const SEARCHES_A_DAY = 400;
const kept = new Map<string, { at: number; offers: Promise<Offer[]> }>();

/** What an item costs online today, with links. The shopkeeper never sees these prices. */
export async function POST(req: Request) {
  if (limited(req, "market", 6, 40)) return fail("rate_limited");
  const body = (await req.json().catch(() => null)) as { item?: unknown } | null;
  const item = typeof body?.item === "string" ? body.item.replace(/[\p{C}<>{}]/gu, " ").replace(/\s+/g, " ").trim() : "";
  if (!item || item.length > 80) return fail("bad_request");
  const id = item.toLowerCase();
  let hit = kept.get(id);
  if (!hit || Date.now() - hit.at > KEEP_MS) {
    if (!hasKey()) return fail("not_configured");
    if (limited(req, "market-search", 3, 15) || !allow("market:all", SEARCHES_A_DAY, 86_400_000)) return fail("rate_limited");
    if (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value!);
    hit = { at: Date.now(), offers: findOffers(item) };
    kept.set(id, hit);
    // A failed search, or one that found nothing, may work next time.
    const mine = hit, forget = () => { if (kept.get(id) === mine) kept.delete(id); };
    hit.offers.then((o) => { if (!o.length) forget(); }, forget);
  }
  try {
    return Response.json({ offers: await hit.offers });
  } catch (e) {
    return fail(sarvamFailure("agents", e));
  }
}
