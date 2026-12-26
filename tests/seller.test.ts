import { beforeEach, describe, expect, it, vi } from "vitest";
import { buyerTemplate, checkBuyer, createSale, isBluff, MAX_SELL_ROUNDS, saidFinal, saleView, sell, sellerMove, sellerRules, tally, type GoodId, type SaleState, type SellerMove } from "@/lib/engine/seller";
import { open } from "@/lib/server/token";
import type { Sale } from "@/lib/server/sale";

const m = vi.hoisted(() => ({ transcribe: vi.fn(), readSale: vi.fn(), phraseBuyer: vi.fn(), judgeFinal: vi.fn(), fromEnglish: vi.fn(), toEnglish: vi.fn() }));
vi.mock("@/lib/sarvam/client", () => ({ hasKey: () => true }));
vi.mock("@/lib/sarvam/stt", () => ({ transcribe: m.transcribe }));
vi.mock("@/lib/sarvam/chat", () => ({ readSale: m.readSale, phraseBuyer: m.phraseBuyer }));
vi.mock("@/lib/sarvam/prism", () => ({ judgeFinal: m.judgeFinal }));
vi.mock("@/lib/sarvam/translate", () => ({ fromEnglish: m.fromEnglish, toEnglish: m.toEnglish }));
process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-chars";
const { POST } = await import("@/app/api/sell/route");

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const move = (o: Partial<SellerMove>): SellerMove => ({ price: null, final: false, accepts: false, ...o });
const state = (o: Partial<SaleState> = {}): SaleState => ({ good: "mixer", asking: 4500, floor: 3000, budget: 3700, price: 4500, offer: 2200, round: 0, stalls: 0, claims: [], pending: null, status: "open", finalPrice: null, ...o });

describe("the buyer's engine", () => {
  it("keeps every rule over 3,000 random sales", () => {
    // Plain checks: a hundred thousand calls to expect() take seconds.
    const must = (ok: boolean, rule: string, s: SaleState) => { if (!ok) throw new Error(`${rule}: ${JSON.stringify(s)}`); };
    for (let i = 1; i <= 3000; i++) {
      const r = rng(i);
      let s = createSale((["saree", "mixer", "headphones"] as GoodId[])[i % 3]!, r);
      must(s.offer < s.floor && s.floor < s.budget && s.budget < s.asking, "opening offer < lowest < budget < first price", s);
      while (s.status === "open") {
        const before = s;
        const price = r() < 0.7 ? Math.round(s.floor * 0.8 + r() * (s.asking * 1.1 - s.floor * 0.8)) : null;
        const { state: next, decision } = sell(s, move({ price, final: r() < 0.4, accepts: r() < 0.05, confirms: r() < 0.5 ? "yes" : null }), r() < 0.1 ? null : r());
        s = next;
        must(s.offer >= before.offer && s.offer <= s.budget, "offers only rise, up to the budget", s);
        must(s.price <= before.price, "the seller's price never rises", s);
        must(s.finalPrice === null || s.finalPrice <= s.budget, "never pays over the budget", s);
        must(decision.price === null || ["confirm", "deal"].includes(decision.reason) || decision.price === s.offer, "says its own offer", s);
        must((["hinglish", "en"] as const).every((lang) => checkBuyer(buyerTemplate(decision, lang), decision)), `backup line for ${decision.reason}`, s);
        must(s.round <= MAX_SELL_ROUNDS + 1, "ends in time", s);
      }
    }
  }, 30_000);
  it("buys when it believes a final it can afford, and pushes when it does not", () => {
    const say = move({ price: 3500, final: true });
    expect(sell(state(), say, 0.2).state).toMatchObject({ status: "deal", finalPrice: 3500 });
    const doubt = sell(state(), say, 0.9);
    expect(doubt.decision.reason).toBe("doubts_final");
    // Holding firm on the same price wins it over.
    expect(sell(doubt.state, move({ final: true }), 0.9).state.finalPrice).toBe(3500);
  });
  it("records the truth of each final from the seller's own lowest price", () => {
    expect(sell(state(), move({ price: 3500, final: true }), 0.2).state.claims).toEqual([{ price: 3500, bluff: true, guess: 0.2 }]);
    expect(isBluff(state(), 3090)).toBe(false);
    expect(isBluff(state(), 3091)).toBe(true);
  });
  it("counts a final even when the buyer takes it at once", () => {
    expect(sell(state({ offer: 3600 }), move({ price: 3500, final: true }), 0.7).state).toMatchObject({ status: "deal", claims: [{ price: 3500, bluff: true, guess: 0.7 }] });
  });
  it("counts one claim when a final has to be confirmed", () => {
    const a = sell(state({ floor: 3000, offer: 2200 }), move({ price: 2900, final: true }), 0.3);
    expect(a.decision.reason).toBe("confirm");
    const b = sell(a.state, move({ price: 2900, final: true }), 0.2);
    expect(b.state).toMatchObject({ status: "deal", finalPrice: 2900 });
    expect(b.state.claims).toHaveLength(1);
  });
  it("puts all its money down once when it believes a final it cannot afford, then leaves", () => {
    const a = sell(state(), move({ price: 4000, final: true }), 0.1);
    expect(a.decision).toEqual({ reason: "last_offer", price: 3700 });
    expect(sell(a.state, move({ final: true }), 0.1).state.status).toBe("buyer_left");
  });
  it("asks before it lets anyone sell at a loss or on an unclear price", () => {
    const a = sell(state(), move({ accepts: true }), null);
    expect(a.decision).toEqual({ reason: "confirm", price: 2200 });
    expect(sell(a.state, move({ confirms: "yes" }), null).state.finalPrice).toBe(2200);
    expect(sell(a.state, move({ confirms: "no" }), null).state.status).toBe("open");
    expect(sell(state(), move({ price: 3500, unclear: true }), null).state.price).toBe(4500);
  });
  it("keeps the buyer's budget hidden until the end", () => {
    expect(saleView(state()).budget).toBeNull();
    expect(saleView(state({ status: "deal", finalPrice: 3500 })).budget).toBe(3700);
  });
  it("counts only finals that Prism judged", () => {
    expect(tally([{ price: 1, bluff: true, guess: 0.2 }, { price: 1, bluff: true, guess: 0.8 }, { price: 1, bluff: true, guess: null }, { price: 1, bluff: false, guess: 0.7 }])).toEqual({ bluffs: 2, fooled: 1, honest: 1, doubted: 1 });
  });
});

describe("hearing the seller", () => {
  it("knows a final from a price that is not final", () => {
    for (const t of ["3500 final hai", "यह आखिरी दाम है", "इससे कम नहीं होगा", "last price 3500", "3,500 फ़ाइनल"]) expect(saidFinal(t), t).toBe(true);
    for (const t of ["3500 lagega", "यह final नहीं है", "not final, 3500"]) expect(saidFinal(t), t).toBe(false);
  });
  it("never uses a price that was not spoken", () => {
    expect(sellerMove("साढ़े तीन हज़ार में ले जाइए", { price: 3500, final: false, accepts: false }, state())).toMatchObject({ price: 3500, unclear: false });
    expect(sellerMove("kam nahi hoga", { price: 3900, final: true, accepts: false }, state())).toMatchObject({ price: null, unclear: true });
    expect(sellerMove("35 final", { price: 35, final: true, accepts: false }, state())).toMatchObject({ price: 3500, unclear: true });
  });
  it("does not take a refusal for a yes", () => {
    expect(sellerRules("theek hai, le jao").accepts).toBe(true);
    expect(sellerRules("nahi, itne mein theek hai nahi").accepts).toBe(false);
  });
});

describe("the API", () => {
  let ip = 0;
  const call = async (parts: Record<string, string | Blob>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(parts)) f.set(k, v);
    const res = await POST(new Request("http://x/api/sell", { method: "POST", headers: { "x-real-ip": `10.7.0.${++ip}` }, body: f }));
    return { status: res.status, body: await res.json() };
  };
  const begin = (lang = "hinglish") => call({ setup: JSON.stringify({ good: "mixer", lang }) });
  beforeEach(() => { vi.resetAllMocks(); vi.spyOn(console, "error").mockImplementation(() => {}); m.phraseBuyer.mockRejectedValue(new Error("down")); });

  it("never tells Prism or the model the seller's lowest price, or the browser the budget", async () => {
    const s = await begin();
    const sale = open<Sale>("sale", s.body.token)!;
    expect(s.body.view).toMatchObject({ floor: sale.state.floor, budget: null });
    m.readSale.mockResolvedValue({ price: 4321, final: true, accepts: false });
    m.judgeFinal.mockResolvedValue(0.8);
    const r = await call({ token: s.body.token, text: "4321 final hai" });
    expect(r.body.claimed).toEqual({ price: 4321, bluff: true, guess: 0.8 });
    const seen = JSON.stringify(m.judgeFinal.mock.calls);
    for (const secret of [sale.state.floor, sale.state.budget]) expect(seen).not.toContain(String(secret));
    expect(JSON.stringify(r.body.view)).not.toContain(String(sale.state.budget));
    expect(m.judgeFinal).toHaveBeenCalledTimes(1);
  });
  it("words both answers to a final while Prism decides, and says the one that fits", async () => {
    const s = await begin();
    m.readSale.mockResolvedValue({ price: 4300, final: true, accepts: false });
    m.phraseBuyer.mockImplementation(async (d: { reason: string; price: number }) => (d.reason === "doubts_final" ? `Hmm, ₹${d.price}?` : `मान लिया, ₹${d.price}।`));
    let decide!: (p: number) => void;
    m.judgeFinal.mockReturnValue(new Promise((r) => { decide = r; }));
    const turn = call({ token: s.body.token, text: "4300 final hai" });
    await vi.waitFor(() => expect(m.phraseBuyer).toHaveBeenCalledTimes(2));
    decide(0.9);
    expect((await turn).body.reply).toMatch(/^Hmm/);
    expect(m.phraseBuyer).toHaveBeenCalledTimes(2);
  });
  it("goes on without Prism's guess after 2 seconds", async () => {
    const s = await begin();
    m.readSale.mockResolvedValue({ price: 4300, final: true, accepts: false });
    m.judgeFinal.mockReturnValue(new Promise(() => {}));
    const r = await call({ token: s.body.token, text: "4300 final hai" });
    expect(r.body.claimed).toMatchObject({ price: 4300, guess: null });
  });
  it("still plays when every model is down", async () => {
    const s = await begin();
    m.readSale.mockRejectedValue(new Error("down"));
    m.judgeFinal.mockRejectedValue(new Error("down"));
    const r = await call({ token: s.body.token, text: "4000 final hai" });
    expect(r.status).toBe(200);
    expect(r.body.claimed).toMatchObject({ price: 4000, guess: null });
  });
  it("throws away a model line with another price or an early yes", async () => {
    const s = await begin();
    m.readSale.mockResolvedValue({ price: 4200, final: false, accepts: false });
    for (const bad of ["₹1 में दीजिए", "Deal पक्की!"]) {
      m.phraseBuyer.mockResolvedValue(bad);
      expect((await call({ token: s.body.token, text: "4200" })).body.reply).not.toBe(bad);
    }
  });
  it("asks when the two hearings of a price differ", async () => {
    m.fromEnglish.mockImplementation(async (t: string) => t);
    const s = await begin("ta");
    m.transcribe.mockResolvedValue({ text: "3500", english: "3600" });
    m.readSale.mockResolvedValue({ price: 3600, final: true, accepts: false });
    const r = await call({ token: s.body.token, audio: new Blob(["x"], { type: "audio/webm" }) });
    expect(r.body.view.price).toBe(4500);
    expect(r.body.claimed).toBeNull();
  });
  it("refuses bad input and closed or foreign tokens", async () => {
    expect((await call({ setup: "{}" })).status).toBe(400);
    expect((await call({ token: "junk", text: "hi" })).status).toBe(410);
    expect((await call({})).status).toBe(410);
  });
});
