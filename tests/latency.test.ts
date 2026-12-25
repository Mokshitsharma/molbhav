import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { post } from "@/lib/client/api";
import { soundsFinished } from "@/lib/client/endpoint";
import { guard, hedge, Overloaded } from "@/lib/server/guard";

const turn = (transcript: string, more = {}) => ({ heard: true, transcript, action: "counter", debug: { intent: "offer" }, ...more });

describe("ending the buyer's turn", () => {
  it.each(["3500 में दे दो ना।", "थोड़ा कम कीजिए", "ठीक है, दे दीजिए।", "Can you do 3500 please?"])("answers quickly after %s", (t) => {
    expect(soundsFinished(turn(t))).toBe(true);
  });
  it.each(["मैं 3000", "तीन हज़ार।", "₹3,000।", "3500 दूँगा लेकिन", "I can pay 3000 and", "देखिए…", ""])("waits longer after %s", (t) => {
    expect(soundsFinished(turn(t))).toBe(false);
  });
  it("waits when the line was unclear or not heard", () => {
    expect(soundsFinished(turn("3500 में दे दो", { heard: false }))).toBe(false);
    expect(soundsFinished(turn("3500 में दे दो", { action: "clarify" }))).toBe(false);
    expect(soundsFinished(turn("वो जो है ना", { debug: { intent: "off_topic" } }))).toBe(false);
  });
});

describe("circuit breaker", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const down = () => Promise.reject(Object.assign(new Error("down"), { statusCode: 503 }));
  const trip = async (name: string) => { for (let i = 0; i < 5; i++) await expect(guard(name, down)).rejects.toThrow("down"); };

  it("stops calling a failing service, tries once after 10 s, and recovers", async () => {
    await trip("a");
    const call = vi.fn(async () => "ok");
    await expect(guard("a", call)).rejects.toBeInstanceOf(Overloaded);
    expect(call).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10_001);
    let answer = undefined as unknown as (v: string) => void;
    const probe = guard("a", () => new Promise<string>((r) => { answer = r; }));
    await expect(guard("a", call)).rejects.toBeInstanceOf(Overloaded);
    answer("ok");
    expect(await probe).toBe("ok");
    expect(await guard("a", call)).toBe("ok");
  });
  it("opens again if the trial call fails, and leaves other services alone", async () => {
    await trip("b");
    vi.advanceTimersByTime(10_001);
    await expect(guard("b", down)).rejects.toThrow("down");
    await expect(guard("b", async () => 1)).rejects.toBeInstanceOf(Overloaded);
    expect(await guard("c", async () => 1)).toBe(1);
  });
  it("does not trip on our own bad requests or unreadable model output", async () => {
    for (let i = 0; i < 8; i++) {
      await expect(guard("d", () => Promise.reject(Object.assign(new Error("bad"), { statusCode: 400 })))).rejects.toThrow("bad");
      await expect(guard("d", async () => JSON.parse("{"))).rejects.toThrow();
    }
    expect(await guard("d", async () => 1)).toBe(1);
  });
  it("caps calls in flight", async () => {
    const held = Array.from({ length: 100 }, () => new Promise<void>((r) => setTimeout(r, 1000)));
    const running = held.map((h) => guard("e", () => h));
    await expect(guard("e", async () => 1)).rejects.toBeInstanceOf(Overloaded);
    vi.advanceTimersByTime(1000);
    await Promise.all(running);
    expect(await guard("e", async () => 1)).toBe(1);
  });
});

describe("hedged request", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const after = <T,>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));

  it("makes one call when the first is quick, and none after a failure", async () => {
    const quick = vi.fn(() => after(100, "a"));
    const p = hedge(quick, 1000);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await p).toBe("a");
    expect(quick).toHaveBeenCalledTimes(1);
    const bad = vi.fn(() => Promise.reject(new Error("no")));
    await expect(hedge(bad, 1000)).rejects.toThrow("no");
    await vi.advanceTimersByTimeAsync(5000);
    expect(bad).toHaveBeenCalledTimes(1);
  });
  it("takes the second answer when the first is stuck, and cancels the first", async () => {
    const signals: AbortSignal[] = [];
    const p = hedge((s) => { signals.push(s); return signals.length === 1 ? after(60_000, "slow") : after(100, "fast"); }, 1000);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await p).toBe("fast");
    expect(signals[0].aborted).toBe(true);
  });
});

describe("a dead connection", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const hang = (init: RequestInit) => new Promise<Response>((_, no) => init.signal!.addEventListener("abort", () => no(new Error("aborted"))));
  const stub = (...answers: ((init: RequestInit) => Promise<Response>)[]) => {
    const f = vi.fn((_: string, init: RequestInit) => answers[f.mock.calls.length - 1](init));
    vi.stubGlobal("fetch", f);
    return f;
  };
  const ok = async () => Response.json({ a: 1 });

  it("is raced by a second try on a separate connection after 2.5 s", async () => {
    const f = stub(hang, ok);
    const p = post("/x", () => "b");
    await vi.advanceTimersByTimeAsync(2_400);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(await p).toEqual({ a: 1 });
    expect(f.mock.calls.map(([, i]) => i.credentials)).toEqual(["same-origin", "omit"]);
    expect(f.mock.calls[0][1].signal!.aborted).toBe(true);
    expect(f.mock.calls[1][1].signal!.aborted).toBe(false);
  });
  it("is retried at once when the first try fails, and only once", async () => {
    const no = async () => { throw new Error("changed"); };
    const f = stub(no, no);
    await expect(post("/x", () => "b")).rejects.toBe("network");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("makes no second try when quick, when cancelled, or when told not to", async () => {
    const f = stub(ok, hang, async () => { throw new Error("x"); });
    await post("/x", () => "b");
    const stop = new AbortController();
    const p = post("/x", () => "b", stop.signal);
    stop.abort();
    await expect(p).rejects.toBe("network");
    await expect(post("/x", () => "b", undefined, false)).rejects.toBe("network");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(f).toHaveBeenCalledTimes(3);
  });
});
