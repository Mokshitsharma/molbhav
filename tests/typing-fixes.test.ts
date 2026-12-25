import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { post } from "@/lib/client/api";
import { checkReply } from "@/lib/engine/reply";
import type { Decision } from "@/lib/engine/types";

const down = { action: "counter", price: 3950, reason: "conceded", isFinal: false } as Decision;
const last = { ...down, isFinal: true } as Decision;
const hold = { ...last, action: "hold", reason: "at_limit" } as Decision;

describe("a line that lowers the price never says it stays", () => {
  it.each([
    "Beta, cash is fine, but my price does not change. This is ₹3,950, my final price.",
    "The price won’t move. ₹3,950 is final.",
    "I cannot reduce my price. My final price is ₹3,950.",
    "I will not change the rate, ₹3,950 is final.",
    "Same price for everyone, ₹3,950 final.",
    "अरे beta, bulk का सुनकर मैं price कम नहीं कर सकती। मेरा final price ₹3,950 है।",
    "दाम नहीं बदलेगा, ₹3,950 final है।",
  ])("%s", (t) => {
    expect(checkReply(t, last)).toEqual({ ok: false, why: "denies_the_drop" });
    expect(checkReply(t, hold)).toEqual({ ok: true });
  });
  it.each([
    "₹3,950 is my final price. I cannot reduce it further.",
    "My final price is ₹3,950, I can't go lower than this.",
    "अब और कम नहीं कर सकती। मेरा final price ₹3,950 है।",
    "मेरा final price ₹3,950 है, इससे कम नहीं।",
    "Cash or UPI, it does not change my stock. ₹3,950 is final.",
  ])("allows: %s", (t) => expect(checkReply(t, last)).toEqual({ ok: true }));
  it("still allows an ordinary lower price", () => expect(checkReply("Quality कम नहीं है, ₹3,950 में दूँगी।", down)).toEqual({ ok: true }));
});

describe("a short loss of network", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const net = (backAt: number) => {
    const t0 = Date.now();
    const f = vi.fn(async () => { if (Date.now() - t0 < backAt) throw new TypeError("Failed to fetch"); return Response.json({ ok: 1 }); });
    vi.stubGlobal("fetch", f);
    return f;
  };
  it("gets through when the network is back in 1 or 5 seconds", async () => {
    for (const ms of [1_000, 5_000]) {
      net(ms);
      const r = post("/x", () => "b");
      await vi.advanceTimersByTimeAsync(7_000);
      await expect(r).resolves.toEqual({ ok: 1 });
    }
  });
  it("gives up after five tries, in about 6 seconds", async () => {
    const f = net(1e9);
    const r = post("/x", () => "b").catch((e) => e);
    await vi.advanceTimersByTimeAsync(7_000);
    await expect(r).resolves.toBe("network");
    expect(f).toHaveBeenCalledTimes(5);
  });
  it("sends a file only once when told not to repeat", async () => {
    const f = net(1e9);
    const r = post("/x", () => "b", undefined, false).catch((e) => e);
    await vi.advanceTimersByTimeAsync(7_000);
    await expect(r).resolves.toBe("network");
    expect(f).toHaveBeenCalledTimes(1);
  });
});
