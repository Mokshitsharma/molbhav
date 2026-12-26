import { describe, expect, it, vi } from "vitest";
import { EarlyReply } from "@/lib/client/early";

const clip = new Blob(["x"]);
const later = <T,>() => { let done!: (v: T) => void; const p = new Promise<T>((r) => { done = r; }); return { p, done }; };
const tick = () => new Promise((r) => setTimeout(r));

describe("a reply started during a pause", () => {
  it("loads its voice, ends a finished sentence sooner, and is handed over once", async () => {
    const ready = vi.fn();
    const early = new EarlyReply<string>(async () => "yes", ready, (d) => d === "yes");
    expect(early.settled()).toBe(false);
    early.pause(clip);
    await tick();
    expect(ready).toHaveBeenCalledWith("yes");
    expect(early.settled()).toBe(true);
    expect(await early.take()).toBe("yes");
    expect(await early.take()).toBeNull();
  });
  it("is cancelled when they keep talking, and never loads a stale voice", async () => {
    const first = later<string>(), ready = vi.fn(), signals: AbortSignal[] = [];
    const early = new EarlyReply<string>((_, s) => { signals.push(s); return signals.length === 1 ? first.p : Promise.resolve("new"); }, ready, () => true);
    early.pause(clip);
    early.resume();
    expect(signals[0]!.aborted).toBe(true);
    early.pause(clip);
    first.done("old");
    expect(await early.take()).toBe("new");
    await tick();
    expect(ready).not.toHaveBeenCalledWith("old");
  });
  it("gives nothing when it failed, so the page asks again", async () => {
    const early = new EarlyReply<string>(() => Promise.reject(new Error("down")), () => {}, () => true);
    early.pause(clip);
    expect(await early.take()).toBeNull();
  });
});
