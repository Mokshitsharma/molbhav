import { afterEach, describe, expect, it, vi } from "vitest";
import { formTarget } from "@/lib/server/feedback";

const { POST } = await import("@/app/api/feedback/route");
const LINK = "https://docs.google.com/forms/d/e/1FAIp-Q_x/viewform?usp=pp_url&entry.11=IMPROVE&entry.22=9&entry.33=LIKED";
let ip = 0;
const send = (body: unknown, who = `10.1.0.${++ip}`) => POST(new Request("http://x/api/feedback", { method: "POST", headers: { "x-real-ip": who }, body: JSON.stringify(body) }));
const good = { rating: 9, liked: "voice", improve: "" };
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("feedback", () => {
  it("finds each field from the pre-filled link, in any order", () => {
    expect(formTarget(LINK)).toEqual({ action: "https://docs.google.com/forms/d/e/1FAIp-Q_x/formResponse", rating: "entry.22", liked: "entry.33", improve: "entry.11" });
  });
  it("refuses other sites, unfinished links and no link", () => {
    for (const l of [undefined, "", "junk", LINK.replace("docs.google.com", "evil.com"), LINK.replace("LIKED", "x")]) expect(formTarget(l)).toBeNull();
  });
  it("sends the answers to the form", async () => {
    vi.stubEnv("FEEDBACK_FORM", LINK);
    const f = vi.fn<typeof fetch>(async () => new Response("ok"));
    vi.stubGlobal("fetch", f);
    expect((await send(good)).status).toBe(200);
    expect(String(f.mock.calls[0]![1]!.body)).toBe("entry.22=9&entry.33=voice&entry.11=");
  });
  it("never says sent when the form refused, asked for a sign-in, or is not set up", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("FEEDBACK_FORM", "");
    expect((await send(good)).status).toBe(503);
    vi.stubEnv("FEEDBACK_FORM", LINK);
    for (const status of [400, 302]) {
      vi.stubGlobal("fetch", async () => new Response(null, { status }));
      expect((await send(good)).status).toBe(502);
    }
  });
  it("checks the rating and limits repeats", async () => {
    vi.stubEnv("FEEDBACK_FORM", LINK);
    vi.stubGlobal("fetch", async () => new Response("ok"));
    for (const rating of [0, 11, 5.5, "9"]) expect((await send({ ...good, rating })).status).toBe(400);
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await send(good, "10.9.9.9")).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
});
