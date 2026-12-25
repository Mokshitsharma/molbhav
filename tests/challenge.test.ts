import { describe, expect, it } from "vitest";
import { dealFrom, makeChallenge, played, whoWon, type Played } from "@/lib/engine/challenge";
import { createDeal, decide, publicView } from "@/lib/engine/engine";
import type { BuyerMove, DealState } from "@/lib/engine/types";
import type { Session } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-chars";
const { POST: show } = await import("@/app/api/challenge/route");
const { POST: begin } = await import("@/app/api/session/route");
const { POST: coach } = await import("@/app/api/coach/route");
const call = async (f: (r: Request) => Promise<Response>, body: unknown) => {
  const res = await f(new Request("http://x/api", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const p = (finalPrice: number | null, score = 50): Played => ({ finalPrice, score, bluffs: 1, caught: 0 });
const deal = (random: number, shopkeeperId: DealState["shopkeeperId"] = "fast") => createDeal({ item: "kurta", askingPrice: 2000, targetPrice: 1400, shopkeeperId, random });

describe("beat my bargain", () => {
  it("gives the friend the same shopkeeper, who answers the same moves the same way", () => {
    for (const keeper of ["friendly", "stubborn", "fast"] as const) for (const random of [0, 0.123456, 0.5, 0.999999]) {
      let a = deal(random, keeper);
      let b = dealFrom(makeChallenge(a, p(1500)));
      expect(b).toEqual(a);
      for (const offer of [1000, 1200, 1300, 1400]) {
        if (a.status !== "open") break;
        const move = { intent: "offer", offer, tactics: [] } as unknown as BuyerMove;
        a = decide(a, move).state;
        b = decide(b, move).state;
        expect(b).toEqual(a);
      }
    }
  });
  it("shows the friend the price to beat, but never the floor or seed", async () => {
    const d = deal(0.5);
    const token = seal("challenge", makeChallenge(d, p(1700)), 60);
    const r = await call(show, { token });
    expect(r.body).toEqual({ item: "kurta", askingPrice: 2000, targetPrice: 1400, shopkeeperId: "fast", played: p(1700) });
    expect(JSON.stringify(r.body)).not.toContain(String(d.floor));
  });
  it("starts the friend's deal from the link, in the friend's language", async () => {
    const d = deal(0.7);
    const r = await call(begin, { challenge: seal("challenge", makeChallenge(d, p(1700)), 60), lang: "ta" });
    const s = open<Session>("deal", r.body.token)!;
    expect(s.deal).toEqual(d);
    expect(s.lang).toBe("ta");
    expect(r.body.view).toEqual(publicView(d));
  });
  it("refuses changed, expired and wrong-kind links", async () => {
    const good = seal("challenge", makeChallenge(deal(0.5), p(1700)), 60);
    const bad = [good.slice(0, -3) + "abc", seal("challenge", makeChallenge(deal(0.5), p(1)), -1), seal("deal", { deal: deal(0.5) }, 60), "x"];
    for (const challenge of bad) {
      expect((await call(begin, { challenge, lang: "en" })).status).toBeGreaterThanOrEqual(400);
      expect((await call(show, { token: challenge })).status).toBeGreaterThanOrEqual(400);
    }
  });
  it("puts the result in the scorecard's link, without anything the player said", async () => {
    const d: DealState = { ...deal(0.5), status: "deal", finalPrice: 1800, currentPrice: 1800, round: 1 };
    const token = seal("deal", { deal: d, lang: "en", recent: [{ who: "buyer", text: "my private words" }], turns: [] } as unknown as Session, 60);
    const r = await call(coach, { token });
    const c = open<ReturnType<typeof makeChallenge>>("challenge", r.body.challenge)!;
    expect(c.played).toEqual(played(r.body.card));
    expect(c.floor).toBe(d.floor);
    expect(JSON.stringify(c)).not.toContain("private");
  });
  it("picks the winner by price, then by score", () => {
    expect(whoWon(p(1500), p(1600))).toBe("me");
    expect(whoWon(p(1700, 90), p(1600, 10))).toBe("friend");
    expect(whoWon(p(null), p(1900))).toBe("friend");
    expect(whoWon(p(1600, 60), p(1600, 50))).toBe("me");
    expect(whoWon(p(null), p(null))).toBe("tie");
  });
});
