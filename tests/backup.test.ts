import { beforeEach, describe, expect, it, vi } from "vitest";
import { SarvamAIError } from "sarvamai";

const mocks = vi.hoisted(() => ({ chat: vi.fn(), translate: vi.fn(), dictate: vi.fn() }));
vi.mock("@/lib/sarvam/client", () => ({ hasKey: () => true, sarvam: () => ({ chat: { completionsV2: mocks.chat }, text: { translate: mocks.translate }, dictate: { transcribe: mocks.dictate } }) }));
const { readIntent, readTag } = await import("@/lib/sarvam/chat");
const { fromEnglish } = await import("@/lib/sarvam/translate");
const { readBrief } = await import("@/lib/sarvam/dictate");

const session = { deal: { currentPrice: 4500 }, lang: "hinglish", recent: [], turns: [] } as never;
const answer = (o: unknown) => ({ choices: [{ message: { content: JSON.stringify(o) } }] });
beforeEach(() => void vi.resetAllMocks());

describe("Gemma 4 as the backup brain", () => {
  it("answers when Sarvam 105B is down", async () => {
    mocks.chat.mockImplementation(async ({ model }: { model: string }) => {
      if (model !== "gemma4") throw new SarvamAIError({ message: "down", statusCode: 503 });
      return answer({ intent: "offer", tactic: "none", offer: 3500 });
    });
    expect(await readIntent("3500 dunga", session)).toEqual({ intent: "offer", tactic: "none", offer: 3500 });
    expect(mocks.chat.mock.calls.map(([r]) => r.model)).toEqual(["sarvam-105b-conversations", "gemma4"]);
  });
  it("is not tried when the account has no credits", async () => {
    mocks.chat.mockRejectedValue(new SarvamAIError({ message: "no credits", statusCode: 402 }));
    await expect(readIntent("3500 dunga", session)).rejects.toThrow();
    expect(mocks.chat).toHaveBeenCalledTimes(1);
  });
  it("says it saw nothing instead of guessing a price", async () => {
    mocks.chat.mockResolvedValue(answer({ item: "", price: 0 }));
    expect(await readTag(Buffer.from("x"))).toEqual({ item: null, price: null });
  });
});

describe("translation and dictation", () => {
  it("throws away a translation that changed the price", async () => {
    mocks.translate.mockResolvedValueOnce({ translated_text: "₹3,600க்கு கொடுங்கள்" });
    await expect(fromEnglish("Please give it for ₹3,500.", "ta")).rejects.toThrow("price");
    mocks.translate.mockResolvedValueOnce({ translated_text: "₹3,500 में दे दीजिए" });
    await expect(fromEnglish("Can you give it for ₹3,500?", "ta")).rejects.toThrow("language");
    mocks.translate.mockResolvedValueOnce({ translated_text: "₹3,500க்கு கொடுங்கள்" });
    expect(await fromEnglish("Give it for ₹3,500 please.", "ta")).toContain("3,500");
  });
  it("drops form values that make no sense and uses Dictate's code for Odia", async () => {
    mocks.dictate.mockResolvedValue({ text: "x", output: { text: '{"item":"saree","quoted":-5,"target":1500}' } });
    expect(await readBrief(new Blob(["x"]), "od")).toEqual({ item: "saree", quoted: null, target: 1500, text: "x" });
    expect(mocks.dictate.mock.calls[0][0].language_code).toBe("or-IN");
  });
});
