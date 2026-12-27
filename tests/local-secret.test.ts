import { afterEach, describe, expect, it, vi } from "vitest";
import { open, seal } from "@/lib/server/token";

afterEach(() => vi.unstubAllEnvs());

describe("running without SESSION_SECRET", () => {
  it("works on a developer's computer, also after a reload", async () => {
    vi.stubEnv("SESSION_SECRET", "");
    vi.stubEnv("NODE_ENV", "development");
    const token = seal("deal", { floor: 3500 }, 60);
    expect(open("deal", token)).toEqual({ floor: 3500 });
    vi.resetModules();
    const again = await import("@/lib/server/token");
    expect(again.open("deal", token)).toEqual({ floor: 3500 });
  });
  it("is refused on a live site", () => {
    vi.stubEnv("SESSION_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => seal("deal", {}, 60)).toThrow("SESSION_SECRET");
  });
  it("still refuses a short secret on a developer's computer", () => {
    vi.stubEnv("SESSION_SECRET", "short");
    vi.stubEnv("NODE_ENV", "development");
    expect(() => seal("deal", {}, 60)).toThrow("SESSION_SECRET");
  });
});
