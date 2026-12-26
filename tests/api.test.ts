import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

const mocks = vi.hoisted(() => ({ transcribe: vi.fn(), readIntent: vi.fn(), phrase: vi.fn(), toEnglish: vi.fn(), speak: vi.fn() }));
vi.mock("@/lib/sarvam/client", () => ({ hasKey: () => true }));
vi.mock("@/lib/sarvam/stt", () => ({ transcribe: mocks.transcribe }));
vi.mock("@/lib/sarvam/chat", () => ({ readIntent: mocks.readIntent, phrase: mocks.phrase }));
vi.mock("@/lib/sarvam/translate", () => ({ toEnglish: mocks.toEnglish }));
vi.mock("@/lib/sarvam/tts", () => ({ speak: mocks.speak }));

process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-chars";
const { POST: startDeal } = await import("@/app/api/session/route");
const { POST: turn } = await import("@/app/api/turn/route");
const { GET: speakRoute } = await import("@/app/api/speak/route");

let ip = 0;
const headers = () => ({ "x-real-ip": `10.0.0.${++ip}` });
const start = async (extra = {}) =>
  startDeal(new Request("http://x/api/session", {
    method: "POST", headers: headers(),
    body: JSON.stringify({ item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish", ...extra }),
  }));
const say = async (token: string, parts: Record<string, string | Blob>) => {
  const form = new FormData();
  form.set("token", token);
  for (const [k, v] of Object.entries(parts)) form.set(k, v);
  return turn(new Request("http://x/api/turn", { method: "POST", headers: headers(), body: form }));
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("tokens", () => {
  it("rejects tampering, expiry and the wrong kind", () => {
    const t = seal("deal", { a: 1 }, 60);
    expect(open("deal", t)).toEqual({ a: 1 });
    expect(open("speech", t)).toBeNull();
    expect(open("deal", t.slice(0, -4) + "AAAA")).toBeNull();
    expect(open("deal", seal("deal", {}, -1))).toBeNull();
    expect(open("deal", "junk")).toBeNull();
  });
});

describe("a voice turn", () => {
  it("runs speech to reply and never sends the floor to the browser", async () => {
    const s = await (await start()).json();
    const floor = open<Session>("deal", s.token)!.deal.floor;
    expect(JSON.stringify(s)).not.toContain(String(floor));

    mocks.transcribe.mockResolvedValue({ text: "साढ़े तीन हज़ार दूंगा", english: null });
    mocks.readIntent.mockResolvedValue({ intent: "offer", tactic: "none", offer: 3500 });
    mocks.phrase.mockImplementation(async (d: { price: number; isFinal: boolean }) => `चलो बेटा, ₹${d.price} कर देते हैं।${d.isFinal ? " यह final है।" : ""}`);
    const r = await (await say(s.token, { audio: new Blob(["x"], { type: "audio/webm" }) })).json();
    expect(r).toMatchObject({ heard: true, action: "counter", debug: { intentBy: "model", replyBy: "model" } });
    expect(r.view.currentPrice).toBeLessThan(4500);
    expect(r).not.toHaveProperty("floor");
    expect(r.view).not.toHaveProperty("floor");
  });

  it("replaces a reply that has the wrong price", async () => {
    const s = await (await start()).json();
    mocks.readIntent.mockResolvedValue({ intent: "offer", tactic: "none", offer: 3500 });
    mocks.phrase.mockResolvedValue("ठीक है, ₹100 में ले जाओ");
    const r = await (await say(s.token, { text: "3500 dunga" })).json();
    expect(r.debug).toMatchObject({ replyBy: "template", rejected: "wrong_price" });
    expect(r.reply).not.toContain("₹100 ");
  });

  it("keeps working when the model is down", async () => {
    const s = await (await start()).json();
    mocks.readIntent.mockRejectedValue(new Error("down"));
    mocks.phrase.mockRejectedValue(new Error("down"));
    const r = await (await say(s.token, { text: "3500 dunga" })).json();
    expect(r).toMatchObject({ action: "counter", debug: { intentBy: "rules", replyBy: "template" } });
  });

  it("words the reply once when the quick guess was right, and again when it was wrong", async () => {
    const line = async (d: { price: number; isFinal: boolean }) => `चलो बेटा, ₹${d.price} कर देते हैं।${d.isFinal ? " यह final है।" : ""}`;
    const s = await (await start()).json();
    mocks.phrase.mockImplementation(line);
    mocks.readIntent.mockResolvedValue({ intent: "offer", tactic: "none", offer: 3500 });
    expect((await (await say(s.token, { text: "3500 dunga" })).json()).debug).toMatchObject({ guessed: true, replyBy: "model" });
    expect(mocks.phrase).toHaveBeenCalledTimes(1);

    mocks.phrase.mockClear();
    mocks.readIntent.mockResolvedValue({ intent: "leave", tactic: "none", offer: null });
    const r = await (await say(s.token, { text: "3500 dunga" })).json();
    expect(r.debug.guessed).toBe(false);
    expect(mocks.phrase).toHaveBeenCalledTimes(2);
    expect(r.reply).not.toContain("undefined");
  });

  it("gives the same prices when a line is sent twice, so early replies can be thrown away", async () => {
    const s = await (await start()).json();
    mocks.readIntent.mockResolvedValue({ intent: "offer", tactic: "none", offer: 3500 });
    mocks.phrase.mockRejectedValue(new Error("down"));
    const [a, b] = await Promise.all([say(s.token, { text: "3500 dunga" }), say(s.token, { text: "3500 dunga" })]);
    const [x, y] = [await a.json(), await b.json()];
    expect(x.view).toEqual(y.view);
    expect(x.reply).toBe(y.reply);
  });

  it("bargains in Tamil, taking the price from the English hearing", async () => {
    const s = await (await start({ lang: "ta" })).json();
    expect(s.reply).toMatch(/[\u0b80-\u0bff]/);
    mocks.transcribe.mockResolvedValue({ text: "மூவாயிரத்து ஐநூறு தரேன்", english: "I will give ₹3500." });
    mocks.readIntent.mockResolvedValue({ intent: "offer", tactic: "none", offer: 3500 });
    mocks.phrase.mockRejectedValue(new Error("down"));
    const r = await (await say(s.token, { audio: new Blob(["x"]) })).json();
    expect(r.transcript).toContain("மூவாயிரத்து");
    expect(open<Session>("deal", r.token)!.deal.lastOffer).toBe(3500);
    expect(r.reply).toMatch(/[\u0b80-\u0bff]/);
  });

  it("asks again when a translated price differs from what the model read", async () => {
    const s = await (await start({ lang: "bn" })).json();
    mocks.toEnglish.mockResolvedValue("Give it for ₹3600.");
    mocks.readIntent.mockResolvedValue({ intent: "offer", tactic: "none", offer: 3500 });
    mocks.phrase.mockRejectedValue(new Error("down"));
    const r = await (await say(s.token, { text: "সাড়ে তিন হাজারে দিন" })).json();
    expect(r.action).toBe("clarify");
    expect(open<Session>("deal", r.token)!.deal.lastOffer).toBeNull();
  });

  it("does not spend a round on silence", async () => {
    const s = await (await start()).json();
    mocks.transcribe.mockResolvedValue({ text: "", english: null });
    expect(await (await say(s.token, { audio: new Blob(["x"]) })).json()).toMatchObject({ heard: false });
  });

  it("refuses bad input", async () => {
    expect((await start({ targetPrice: 5000 })).status).toBe(400);
    expect((await say("forged", { text: "hi" })).status).toBe(410);
    const s = await (await start()).json();
    expect((await say(s.token, { audio: new Blob([new Uint8Array(2.02 * 1024 * 1024)]) })).status).toBe(413);
  });
});

describe("speech", () => {
  it("speaks signed lines only, and caches repeats", async () => {
    mocks.speak.mockImplementation(async () => new Blob(["mp3"]).stream());
    const get = (t: string) => speakRoute(new Request(`http://x/api/speak?t=${t}`, { headers: headers() }));
    expect((await get("free-tts-please")).status).toBe(410);
    const { speech } = await (await start()).json();
    const one = await get(speech);
    expect([one.headers.get("x-cache"), await one.text()]).toEqual(["miss", "mp3"]);
    const two = await get(speech);
    expect([two.headers.get("x-cache"), await two.text()]).toEqual(["hit", "mp3"]);
    expect(mocks.speak).toHaveBeenCalledTimes(1);
  });
});

describe("rate limit", () => {
  it("blocks the 11th new deal in a minute", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) {
      codes.push((await startDeal(new Request("http://x", { method: "POST", headers: { "x-real-ip": "9.9.9.9" }, body: "{}" }))).status);
    }
    expect(codes.slice(0, 10).every((c) => c === 400)).toBe(true);
    expect(codes[10]).toBe(429);
  });
});
