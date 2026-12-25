import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDeal, decide, publicView } from "@/lib/engine/engine";
import { understand, heuristicIntent } from "@/lib/engine/interpret";
import { checkReply } from "@/lib/engine/reply";
import { recordTurn, scoreDeal } from "@/lib/engine/score";
import type { BuyerMove, ShopkeeperId } from "@/lib/engine/types";
import type { Session } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

const mocks = vi.hoisted(() => ({ readIntent: vi.fn(), phrase: vi.fn(), betterLine: vi.fn() }));
vi.mock("@/lib/sarvam/client", () => ({ hasKey: () => true }));
vi.mock("@/lib/sarvam/chat", () => mocks);

process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-chars";
const { POST: replay } = await import("@/app/api/replay/route");
const { POST: coach } = await import("@/app/api/coach/route");
const { POST: turn } = await import("@/app/api/turn/route");

let ip = 0;
const call = async (f: (r: Request) => Promise<Response>, body: unknown) => {
  const res = await f(new Request("http://x/api", { method: "POST", headers: { "x-real-ip": `10.9.0.${++ip}` }, body: body instanceof FormData ? body : JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const say = (token: string, text: string) => { const f = new FormData(); f.set("token", token); f.set("text", text); return call(turn, f); };

const ask: BuyerMove = { intent: "ask_discount", tactic: "none", offer: null };
/** Pushes until she bluffs "final", then believes it. */
function missed(keeper: ShopkeeperId, random: number, id: string) {
  let s: Session = { deal: createDeal({ item: "kurta", askingPrice: 9137, targetPrice: 5003, shopkeeperId: keeper, random }), lang: "en", recent: [{ who: "shopkeeper", text: "It is ₹9,137." }], turns: [], call: id };
  const step = (text: string, move: BuyerMove) => {
    const { state, decision } = decide(s.deal, move);
    s = { ...s, deal: state, turns: [...s.turns, recordTurn(s.deal, state, move, decision, text)], recent: [...s.recent, { who: "buyer" as const, text }, { who: "shopkeeper" as const, text: `₹${decision.price ?? ""}${decision.isFinal ? " final" : ""}` }].slice(-6) };
    return decision;
  };
  for (let i = 0; i < 8 && s.deal.status === "open"; i++) {
    const tactic = (["cash", "bulk", "loyalty", "defect"] as const)[i % 4]!;
    const d = step("less please", { ...ask, tactic });
    if (d.isFinal && s.deal.status === "open" && s.deal.claims.at(-1)!.bluff) {
      const moment = s;
      step("ok", { intent: "accept", tactic: "none", offer: null });
      return { moment, done: s };
    }
  }
  return null;
}
const cases = (["friendly", "stubborn", "fast"] as const).flatMap((k) => [0.05, 0.31, 0.52, 0.77, 0.93].flatMap((r, i) => missed(k, r, `${k}${i}`) ?? []));
const tokens = (c: { moment: Session; done: Session }) => ({ result: seal("deal", c.done, 60), moment: seal("deal", c.moment, 60) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const m of Object.values(mocks)) m.mockRejectedValue(new Error("down"));
});

describe("replay this moment", () => {
  it("has real missed bluffs to test with", () => {
    expect(cases.length).toBeGreaterThan(5);
    for (const c of cases) expect(scoreDeal(c.done.deal, c.done.turns, "en").claims.some((x) => x.bluff && !x.caught)).toBe(true);
  });

  it("restores the same floor, seed and history, marked as a replay", async () => {
    for (const c of cases) {
      const r = await call(replay, tokens(c));
      expect(r.status).toBe(200);
      expect(open<Session>("deal", r.body.token)).toEqual({ ...c.moment, replay: true });
      expect(r.body.reply).toBe(c.moment.recent.at(-1)!.text);
    }
  });

  it("never shows the floor, the seed or whether it was a bluff", async () => {
    for (const c of cases) {
      const { deal } = c.moment;
      const r = await call(replay, tokens(c));
      expect(r.body.view).toEqual(publicView(deal));
      expect(r.body.view.claims).toBeNull();
      const shown = JSON.stringify({ reply: r.body.reply, view: r.body.view });
      expect(shown).not.toContain(String(deal.floor));
      expect(shown).not.toContain(String(deal.seed));
      expect(shown).not.toMatch(/floor|seed|"bluff"/);
      const t = await say(r.body.token, "please reduce it a little, I will pay cash");
      expect(t.body.view).not.toHaveProperty("floor");
      if (t.body.view.status === "open") expect(t.body.view.claims).toBeNull();
    }
  });

  it("keeps the price rules: the engine decides, never below the floor, and the replay mark stays", async () => {
    for (const c of cases) {
      const { body } = await call(replay, tokens(c));
      let token: string = body.token;
      for (const offer of [5100, 6000, 7000]) {
        const before = open<Session>("deal", token)!;
        if (before.deal.status !== "open") break;
        const text = `I can pay ${offer}`;
        const r = await say(token, text);
        const now = open<Session>("deal", r.body.token)!;
        const expected = decide(before.deal, understand(text, null, heuristicIntent(text), before.deal));
        expect(now.deal).toEqual(expected.state);
        expect(checkReply(r.body.reply, expected.decision, now.deal.shopkeeperId)).toEqual({ ok: true });
        expect(now.deal.currentPrice).toBeGreaterThanOrEqual(now.deal.floor);
        if (now.deal.finalPrice !== null) expect(now.deal.finalPrice).toBeGreaterThanOrEqual(now.deal.floor);
        expect(now.replay).toBe(true);
        token = r.body.token;
      }
    }
  });

  it("gives a replay's scorecard no challenge link", async () => {
    const c = cases[0]!;
    const first = await call(coach, { token: seal("deal", c.done, 60) });
    expect(first.body).toMatchObject({ replay: false, challenge: expect.any(String) });
    const again = await call(coach, { token: seal("deal", { ...c.done, replay: true }, 60) });
    expect(again.body).toMatchObject({ replay: true, challenge: null });
    expect(again.body.card.score).toBe(first.body.card.score);
  });

  it("refuses an open deal, another deal's moment, a caught bluff and changed tokens", async () => {
    const [a, b] = cases as [typeof cases[0], typeof cases[0]];
    const t = tokens(a);
    const lower: Session = { ...a.done, deal: { ...a.done.deal, finalPrice: a.moment.deal.currentPrice - 100 } };
    for (const body of [
      { result: t.moment, moment: t.moment }, { result: t.result, moment: t.result }, { result: t.result, moment: tokens(b).moment },
      { result: seal("deal", lower, 60), moment: t.moment }, { result: t.result, moment: t.moment.slice(0, -3) + "abc" },
      { result: t.result, moment: seal("deal", a.moment, -1) }, { result: seal("challenge", a.done, 60), moment: t.moment }, {}, null,
    ]) expect((await call(replay, body)).status).toBeGreaterThanOrEqual(400);
  });
});
