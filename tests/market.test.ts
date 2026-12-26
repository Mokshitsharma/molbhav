import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkOffers, pricesOn, type FoundPage } from "@/lib/engine/market";
import { PRICE_AGENT } from "@/lib/sarvam/price-agent";

const m = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.stubGlobal("fetch", m.fetch);
process.env.SARVAM_API_KEY = "k";
const { POST } = await import("@/app/api/market/route");

const page = (url: string, title: string, text: string): FoundPage => ({ url, title, text });
const FAN = page("https://www.croma.com/fan/p/1", "Havells ceiling fan", "## Pricing\nPrice: 2499 INR.\nIn stock.");

describe("selling prices on a page", () => {
  it.each([
    ["Price: 2099 INR.", [2099]], ["₹1,380 MRP₹5,999 (77% off)", [1380]], ["₹2,199 ₹4,190 47% off\n\nUpto ₹1,150 Off on Exchange", [2199]],
    ["Rs.300 Instant Off\n\n ₹4,299 \n\n(Incl. all Taxes)\n\n₹5,295(Save ₹996)", [4299, 5295]], ["Rs. 1770 or EMI from ₹160/month", [1770]],
    ["₹7,990.00", [7990]], ["1,23,456 INR", [123456]], ["Model 2499, 750 W", []], ["", []],
  ])("%s", (text, prices) => expect([...pricesOn(text)]).toEqual(prices));
});

describe("offers from the agent", () => {
  const offer = { url: FAN.url, product: "Havells ceiling fan", price: 2499 };
  it("keeps an offer that its page confirms, with the shop's name from the address", () => {
    expect(checkOffers({ offers: [offer] }, [FAN])).toEqual([{ ...offer, shop: "croma.com" }]);
  });
  it.each([
    ["a price the page does not show", { ...offer, price: 1999 }], ["a page that was never found", { ...offer, url: "https://evil.example/fan" }],
    ["another product", { ...offer, product: "Samsung washing machine" }], ["a price in words", { ...offer, price: "2499" }], ["no product", { ...offer, product: "" }], ["nothing", null],
  ])("drops %s", (_, bad) => expect(checkOffers({ offers: [bad] }, [FAN])).toEqual([]));
  it("drops links that are not https, and survives junk", () => {
    const bad = { ...FAN, url: "javascript:alert(1)" };
    expect(checkOffers({ offers: [{ ...offer, url: bad.url }] }, [bad])).toEqual([]);
    for (const junk of [null, "x", {}, { offers: "x" }]) expect(checkOffers(junk, [FAN])).toEqual([]);
  });
  it("shows one offer per shop, cheapest first, three at most", () => {
    const pages = [2600, 2500, 2700, 2400].map((p, i) => page(`https://shop${i}.in/fan`, "Ceiling fan", `₹${p}`));
    pages.push(page("https://shop3.in/fan-2", "Ceiling fan", "₹2,300"));
    const offers = pages.map((p) => ({ url: p.url, product: "Ceiling fan", price: [...pricesOn(p.text)][0] }));
    expect(checkOffers({ offers }, pages).map((o) => o.price)).toEqual([2300, 2500, 2600]);
  });
});

describe("price check API", () => {
  let ip = 0;
  const ask = (item: unknown, who = `10.9.0.${++ip}`) => POST(new Request("http://x/api/market", { method: "POST", headers: { "x-real-ip": who }, body: JSON.stringify({ item }) }));
  const answer = (offers: unknown[], status = "completed") => m.fetch.mockImplementation(async (url: string, init: RequestInit) => {
    const reply = init.method === "DELETE" ? {} : url.endsWith("/v1/conversations") ? { id: "c1" } : url.endsWith("/v1/responses") ? { responseId: "r1" } : url.endsWith("/status") ? { status }
      : { structuredOutput: { offers }, output: [{ parts: [{ toolName: "web_search", output: { results: [{ url: FAN.url, title: FAN.title, highlights: [FAN.text] }] } }] }] };
    return new Response(JSON.stringify(reply));
  });
  const searches = () => m.fetch.mock.calls.filter(([u]) => String(u).endsWith("/v1/responses"));
  beforeEach(() => { m.fetch.mockReset(); vi.spyOn(console, "error").mockImplementation(() => {}); });

  it("sends only the item's name, returns checked offers, and searches once for the same item", async () => {
    answer([{ url: FAN.url, product: "Havells ceiling fan", price: 2499 }, { url: FAN.url, product: "Havells ceiling fan", price: 99 }]);
    const r = await (await ask("  Ceiling   Fan ")).json();
    expect(r.offers).toEqual([{ url: FAN.url, shop: "croma.com", product: "Havells ceiling fan", price: 2499 }]);
    await ask("ceiling fan");
    expect(searches()).toHaveLength(1);
    expect(JSON.parse(searches()[0][1].body).message.parts).toEqual([{ type: "text", text: "Ceiling Fan" }]);
    expect(m.fetch.mock.calls.some(([, i]) => i.method === "DELETE")).toBe(true);
  });
  it("searches again after a failure or an empty answer", async () => {
    answer([], "failed");
    expect((await ask("Table")).status).toBe(502);
    answer([]);
    expect(await (await ask("Table")).json()).toEqual({ offers: [] });
    await ask("Table");
    expect(searches()).toHaveLength(3);
  });
  it("refuses an empty or long name, and too many searches", async () => {
    answer([]);
    for (const bad of ["", "  ", 5, "x".repeat(81)]) expect((await ask(bad)).status).toBe(400);
    expect(m.fetch).not.toHaveBeenCalled();
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await ask(`Item ${i}`, "10.9.9.9")).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
  it("gives the agent web search and nothing else", () => {
    expect(Object.entries(PRICE_AGENT.settings.builtin_tools).filter(([, on]) => on)).toEqual([["web_search", true]]);
  });
});
