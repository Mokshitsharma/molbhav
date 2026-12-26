import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CopilotState } from "@/lib/engine/copilot";
import { needTranslator } from "@/lib/engine/languages";
import type { SpeechTicket } from "@/lib/server/session";
import { open } from "@/lib/server/token";

const m = vi.hoisted(() => ({ transcribe: vi.fn(), copilotLine: vi.fn(), readSeller: vi.fn(), translate: vi.fn() }));
vi.mock("@/lib/sarvam/client", () => ({ hasKey: () => true, sarvam: () => ({ text: { translate: m.translate } }) }));
vi.mock("@/lib/sarvam/stt", () => ({ transcribe: m.transcribe }));
vi.mock("@/lib/sarvam/chat", () => ({ copilotLine: m.copilotLine }));
vi.mock("@/lib/sarvam/prism", () => ({ readSeller: m.readSeller }));
process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-chars";
const { POST } = await import("@/app/api/copilot/route");

let ip = 0;
const send = async (parts: Record<string, string | Blob>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(parts)) f.set(k, v);
  const res = await POST(new Request("http://x/api/copilot", { method: "POST", headers: { "x-real-ip": `10.8.0.${++ip}` }, body: f }));
  return { status: res.status, body: await res.json() };
};
const begin = (lang: string, theirs?: string, quoted = 4500) => send({ setup: JSON.stringify({ item: "Fan", quoted, target: 3600, max: 3900, lang, theirs }) });
const clip = new Blob(["x"], { type: "audio/webm" });
/** A stand-in translator: tags the words with the language's script and keeps the prices. */
const SCRIPT: Record<string, string> = { "ta-IN": "தமிழ்", "hi-IN": "हिन्दी", "kn-IN": "ಕನ್ನಡ", "en-IN": "English" };
const keep = async (r: { input: string; target_language_code: string }) => ({ translated_text: `${SCRIPT[r.target_language_code]} ${(r.input.match(/₹?[\d,]*\d/g) ?? []).join(" ")}` });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.translate.mockImplementation(keep);
  m.copilotLine.mockRejectedValue(new Error("use our own line"));
  m.readSeller.mockResolvedValue({ bluff: null, tactic: "plain", tacticP: 1 });
});

describe("the shopper and the shopkeeper speak different languages", () => {
  it("knows who needs a translator", () => {
    expect([needTranslator("hinglish", "hi"), needTranslator("hi", "hi"), needTranslator("ta", undefined)]).toEqual([false, false, false]);
    expect([needTranslator("hinglish", "ta"), needTranslator("ta", "hi"), needTranslator("en", "hi")]).toEqual([true, true, true]);
  });
  it("shows the line in the shopper's language and speaks it in the shopkeeper's", async () => {
    const { body } = await begin("hinglish", "ta");
    expect(body.move.line).toContain("हिन्दी");
    expect(body.say).toMatchObject({ lang: "ta" });
    expect(open<SpeechTicket>("speech", body.speech)).toMatchObject({ lang: "ta", text: body.say.text });
    for (const t of [body.move.line, body.say.text]) expect(t).toContain(body.move.price.toLocaleString("en-IN"));
  });
  it("listens in the shopkeeper's language and explains it in the shopper's", async () => {
    const a = await begin("en", "ta");
    m.transcribe.mockResolvedValue({ text: "4,200 ரூபாய்", english: "4,200 rupees" });
    const { body } = await send({ token: a.body.token, audio: clip });
    expect(m.transcribe.mock.calls[0]![1]).toBe("ta");
    expect(body).toMatchObject({ heard: "4,200 ரூபாய்", meaning: "4,200 rupees", current: 4200 });
  });
  it("reads typed words in the shopper's own language", async () => {
    const a = await begin("hinglish", "ta");
    const { body } = await send({ token: a.body.token, text: "4200 bol raha hai" });
    expect(body.current).toBe(4200);
    expect(body.meaning).toBeNull();
  });
  it("plays nothing when a translation changes the price or uses the wrong script", async () => {
    // A new price each time, because good translations are cached.
    for (const [quoted, bad] of [[4700, "தமிழ் ₹3,999"], [5100, "Please give it for less"]] as const) {
      m.translate.mockResolvedValue({ translated_text: bad });
      const { body } = await begin("en", "ta", quoted);
      expect(body.say).toBeNull();
      expect(body.speech).toBeNull();
      expect(body.move.price).toBeLessThanOrEqual(3900);
    }
  });
  it("shows no meaning when the price in it differs, and asks for the price", async () => {
    const a = await begin("hinglish", "kn");
    m.transcribe.mockResolvedValue({ text: "4200 ಆಗುತ್ತೆ", english: "It will be 4300" });
    const { body } = await send({ token: a.body.token, audio: clip });
    expect(body).toMatchObject({ state: "confirm", meaning: null });
    const fixed = await send({ token: body.token, text: body.heard, theirs: "yes", price: "4200" });
    expect(fixed.body).toMatchObject({ state: "ok", current: 4200 });
  });
  it("signs the consent line in the shopkeeper's language only", async () => {
    const { body } = await send({ consent: "ta" });
    expect(open<SpeechTicket>("speech", body.speech)).toMatchObject({ lang: "ta", keeper: "whisper" });
  });
  it("does not wait for Prism: a slow tip is left out", async () => {
    const a = await begin("en", "ta");
    m.readSeller.mockReturnValue(new Promise(() => {}));
    m.transcribe.mockResolvedValue({ text: "4,200 ரூபாய்", english: "4,200 rupees" });
    const { body } = await send({ token: a.body.token, audio: clip });
    expect(body).toMatchObject({ state: "ok", current: 4200, tactic: null });
  });
  it("changes nothing when both speak the same language", async () => {
    const { body } = await begin("hinglish", "hi");
    expect(body.say).toBeNull();
    expect(body.speech).not.toBeNull();
    expect(m.translate).not.toHaveBeenCalled();
    expect(open<CopilotState>("copilot", body.token)!.max).toBe(3900);
  });
});
