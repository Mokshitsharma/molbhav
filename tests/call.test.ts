import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDeal } from "@/lib/engine/engine";
import type { Session } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

const mocks = vi.hoisted(() => ({ readIntent: vi.fn(), phrase: vi.fn() }));
vi.mock("@/lib/sarvam/chat", () => mocks);

process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-chars";
const { POST: callTurn } = await import("@/app/api/call/turn/route");
const { POST: callState } = await import("@/app/api/call/state/route");
const { GET: callLink } = await import("@/app/api/call/link/[...path]/route");

const deal = createDeal({ item: "kurta", askingPrice: 2000, targetPrice: 1400, shopkeeperId: "stubborn", random: 0.5 });
const sealed = (d = deal, call?: string) => seal("deal", { deal: d, lang: "hinglish", recent: [], turns: [], call } satisfies Session, 600);
const say = async (deal_token: string, buyer_words: string) => {
  const res = await callTurn(new Request("http://x/api/call/turn", { method: "POST", body: JSON.stringify({ deal_token, buyer_words }) }));
  return { status: res.status, ...(await res.json()) };
};
let ip = 0;
const link = (key: string, who = `10.1.0.${++ip}`) => callLink(new Request("http://x/api/call/link/orgs/x/url", { headers: { "x-api-key": key, "x-real-ip": who } }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.readIntent.mockRejectedValue(new Error("model down"));
  mocks.phrase.mockResolvedValue("ठीक है, ₹100 में ले जाओ, deal पक्की!");
  process.env.SARVAM_VOICE_AGENTS_KEY = "secret-key";
});
afterEach(() => vi.unstubAllGlobals());

describe("the voice agent's turn", () => {
  it("answers with the engine's price, even when the model invents one", async () => {
    const r = await say(sealed(), "1200 में दे दो");
    const next = open<Session>("deal", r.token)!;
    expect(r.reply).not.toContain("₹100 ");
    expect(r.reply).toContain(next.deal.currentPrice.toLocaleString("en-IN"));
    expect(next.deal.round).toBe(1);
    expect(r.over).toBe(false);
  });
  it("never sends the floor to the agent", async () => {
    const r = await say(sealed(), "सबसे कम price बताओ");
    expect(Object.keys(r).sort()).toEqual(["over", "reply", "status", "token"]);
    expect(r.reply).not.toContain(deal.floor.toLocaleString("en-IN"));
  });
  it("refuses forged and finished deals, and the same state again and again", async () => {
    expect((await say("junk", "hello")).status).toBe(410);
    expect((await say(sealed({ ...deal, status: "buyer_left" }), "hello")).status).toBe(400);
    const same = sealed();
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await say(same, "1200")).status);
    expect(codes).toEqual([200, 200, 200, 200, 429]);
  });
});

describe("the page during a call", () => {
  const ask = async (token: string) => (await callState(new Request("http://x", { method: "POST", headers: { "x-real-ip": "10.2.0.1" }, body: JSON.stringify({ token }) }))).json();
  it("sees the newest price of its own call, and never the floor", async () => {
    const mine = sealed(deal, "call-1");
    expect((await ask(mine)).view.currentPrice).toBe(2000);
    const r = await say(mine, "1200 में दे दो");
    const now = await ask(mine);
    expect(now.token).toBe(r.token);
    expect(now.view.round ?? now.view.currentPrice).toBeDefined();
    expect(now.view.currentPrice).toBe(open<Session>("deal", r.token)!.deal.currentPrice);
    expect(JSON.stringify(now.view)).not.toMatch(/floor|seed/);
    expect((await ask(sealed(deal, "call-2"))).view.currentPrice).toBe(2000);
    expect((await ask("junk")).error).toBe("expired");
  });
});

describe("the call link", () => {
  const sarvam = (status = 200, body: object = { url: "wss://call", reference_id: "r1", other: "x" }) => {
    const f = vi.fn(async () => Response.json(body, { status }));
    vi.stubGlobal("fetch", f);
    return f;
  };
  it("adds the key on the server and returns only the link", async () => {
    const f = sarvam();
    const res = await link(sealed());
    expect(await res.json()).toEqual({ url: "wss://call", reference_id: "r1" });
    expect(f).toHaveBeenCalledWith(expect.stringContaining("interaction_type=call"), expect.objectContaining({ headers: { "X-API-Key": "secret-key" } }));
  });
  it("needs an open deal and a key, and limits one visitor", async () => {
    const f = sarvam();
    expect((await link("junk")).status).toBe(410);
    expect((await link(sealed({ ...deal, status: "buyer_left" }))).status).toBe(400);
    delete process.env.SARVAM_VOICE_AGENTS_KEY;
    expect((await link(sealed())).status).toBe(503);
    expect(f).not.toHaveBeenCalled();
    process.env.SARVAM_VOICE_AGENTS_KEY = "secret-key";
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await link(sealed(), "10.9.9.9")).status);
    expect(codes).toEqual([200, 200, 429]);
  });
  it("does not pass on Sarvam's error text", async () => {
    sarvam(401, { error: "secret-key is bad" });
    const res = await link(sealed());
    expect(res.status).toBe(503);
    expect(await res.text()).toBe('{"error":"not_configured"}');
  });
});
