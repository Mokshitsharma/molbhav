import { describe, expect, it } from "vitest";
import { meter } from "@/lib/client/meter";

describe("bluff meter", () => {
  it("names “final price” pressure only when the engine said final", () => {
    expect(meter(false, { bluff: null, tactic: "final_price" }, null)).toEqual({ percent: null, old: false, tactic: null });
    expect(meter(true, { bluff: null, tactic: "final_price" }, null).tactic).toBe("final_price");
  });
  it("still names another pressure", () => {
    expect(meter(false, { bluff: null, tactic: "quality" }, null).tactic).toBe("quality");
    expect(meter(false, { bluff: null, tactic: "plain" }, null).tactic).toBeNull();
  });
  it("keeps the last final, marked as old, until the next one is read", () => {
    expect(meter(true, { bluff: 0.728, tactic: "hurry" }, null)).toEqual({ percent: 73, old: false, tactic: "hurry" });
    expect(meter(false, { bluff: null, tactic: "quality" }, 73)).toEqual({ percent: 73, old: true, tactic: "quality" });
    expect(meter(true, null, 73)).toEqual({ percent: 73, old: true, tactic: null });
    expect(meter(true, { bluff: 0.2, tactic: "plain" }, 73)).toEqual({ percent: 20, old: false, tactic: null });
  });
  it("ignores a reading that comes without a final", () => {
    expect(meter(false, { bluff: 0.9, tactic: "loss" }, null).percent).toBeNull();
  });
});
