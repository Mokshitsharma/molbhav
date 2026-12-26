/** Online prices found by the search agent. Nothing it says is shown until code finds it on the page it came from. */
export interface Offer { url: string; shop: string; product: string; price: number }
export interface FoundPage { url: string; title: string; text: string }

const MONEY = /(?:₹|\bRs\.?|\bINR)\s*(\d[\d,]*)(?:\.\d+)?|(?<![\d.,])(\d[\d,]*)(?:\.\d+)?\s*INR\b/gi;
const MONTHLY = /^\s*(?:\/|per|a|x|×|p\.?)\s*(?:\d+\s*)?m(?:onth|o\b|\b)/i;
/** Money that is not the price: an exchange offer, a saving or a delivery fee. */
const OTHER_BEFORE = /(?:mrp|m\.r\.p\.?|save|upto|up to|off on|emi(?: from| of| starts? (?:at|from))?|delivery|shipping|cashback|was)\s*[:(]?\s*(?:flat\s*)?$/i;
const OTHER_AFTER = /^\s*(?:instant\s+)?(?:off|cashback|discount|delivery)\b/i;

/** Selling prices written on a page, without crossed-out prices, savings or monthly payments. */
export function pricesOn(text: string): Set<number> {
  const prices = new Set<number>();
  let lastEnd = -1;
  for (const m of text.matchAll(MONEY)) {
    const value = Number((m[1] ?? m[2]).replace(/,/g, "")), before = text.slice(Math.max(0, m.index - 24), m.index), after = text.slice(m.index + m[0].length, m.index + m[0].length + 24);
    // "₹2,199 ₹4,190 47% off": the second amount is the old price.
    const old = lastEnd >= 0 && m.index - lastEnd <= 12 && /^\s*\(?\s*\d+\s*%\s*off/i.test(after);
    lastEnd = m.index + m[0].length;
    if (!old && !MONTHLY.test(after) && !OTHER_BEFORE.test(before) && !OTHER_AFTER.test(after)) prices.add(value);
  }
  return prices;
}

const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{M}\d]{3,}/gu) ?? []);
/** The shop's name comes from the address, so the agent cannot rename a shop. */
const shopOf = (host: string) => host.replace(/^www\./, "").toLowerCase();

/** Keeps an offer only if its page was really found, the page shows that price, and the page is about that product. One per shop, cheapest first. */
export function checkOffers(raw: unknown, pages: FoundPage[]): Offer[] {
  const list = (raw as { offers?: unknown } | null)?.offers;
  const byShop = new Map<string, Offer>();
  for (const o of Array.isArray(list) ? list.slice(0, 8) : []) {
    const { url, product, price } = (o ?? {}) as Record<string, unknown>;
    const found = pages.filter((p) => p.url === url);
    if (!found.length || typeof product !== "string" || typeof price !== "number" || !Number.isInteger(price) || price < 10 || price > 10_000_000) continue;
    let at: URL;
    try { at = new URL(url as string); } catch { continue; }
    if (at.protocol !== "https:") continue;
    if (!found.some((p) => pricesOn(p.text).has(price))) continue;
    const page = words(found.map((p) => `${p.title} ${p.text}`).join(" ")), named = [...words(product)];
    if (!named.length || named.filter((w) => page.has(w)).length < named.length * 0.6) continue;
    const shop = shopOf(at.host), best = byShop.get(shop);
    if (!best || price < best.price) byShop.set(shop, { url: at.href, shop, product: product.replace(/\s+/g, " ").trim().slice(0, 80), price });
  }
  return [...byShop.values()].sort((a, b) => a.price - b.price).slice(0, 3);
}
