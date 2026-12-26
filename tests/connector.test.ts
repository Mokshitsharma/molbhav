import { describe, expect, it } from "vitest";
import tricks from "@/components/tricks.json";
import { POST } from "@/app/api/mcp/route";

let ip = 0;
const send = (body: unknown) => POST(new Request("http://x/api/mcp", { method: "POST", headers: { "x-real-ip": `10.9.0.${++ip}` }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const ask = async (method: string, params?: unknown) => (await send({ jsonrpc: "2.0", id: 1, method, params })).json();
const call = async (name: string, args: unknown) => (await ask("tools/call", { name, arguments: args })).result;

describe("connector for Sarvam Cowork", () => {
  it("says hello in the version asked for, or its newest", async () => {
    expect((await ask("initialize", { protocolVersion: "2025-06-18" })).result.protocolVersion).toBe("2025-06-18");
    expect((await ask("initialize", { protocolVersion: "1999-01-01" })).result.protocolVersion).toBe("2025-11-25");
    expect((await send({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
  });
  it("lists two read-only tools", async () => {
    const { tools } = (await ask("tools/list")).result;
    expect(tools.map((t: { name: string }) => t.name)).toEqual(["get_bargaining_lines", "check_bill"]);
    for (const t of tools) expect(t.annotations).toEqual({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
  });
  it("describes its tools without giving the agent orders, which holds up Sarvam's review", async () => {
    const said = JSON.stringify([(await ask("tools/list")).result, (await ask("initialize")).result]);
    expect(said).not.toMatch(/\b(never|always|must|quote|send|ask the user|report them)\b/i);
  });
  it("matches each trick key to its own page of the phrasebook", async () => {
    const page = { final_price: "final price", hurry: "Hurry", losing_money: "losing money", family: "family", quality: "quality", others_charge_more: "Others charge", extra_charge: "extra", no_bargaining: "No bargaining" };
    expect(Object.keys(page)).toHaveLength(tricks.length);
    for (const [trick, title] of Object.entries(page)) expect((await call("get_bargaining_lines", { trick })).structuredContent.trick).toContain(title);
  });
  it("puts in only the price the user gave, and never makes one up", async () => {
    const own = (await call("get_bargaining_lines", { trick: "hurry", offer: 3200 })).structuredContent.replies;
    expect(own).toHaveLength(5);
    for (const r of own) expect(r.you_say_english.match(/₹\d[\d,]*\d/g)).toEqual(["₹3,200"]);
    expect(JSON.stringify((await call("get_bargaining_lines", { trick: "hurry" })).structuredContent)).not.toMatch(/₹\d/);
  });
  it("finds the ₹200 mistake on the sample bill", async () => {
    const { structuredContent: r } = await call("check_bill", {
      items: [{ name: "Mixer grinder", amount: 4500 }, { name: "Ceiling fan", amount: 4800 }],
      charges: [{ label: "Installation", amount: 600 }, { label: "Delivery", amount: 350 }, { label: "Packing", amount: 150 }],
      total: 10600,
    });
    expect(r).toMatchObject({ lines_add_up_to: 10400, total_on_bill: 10600, difference: 200 });
    expect(r.tips[0].title).toBe("The total is ₹200 more than its lines");
    expect(JSON.stringify(r)).not.toMatch(/\{\w+\}/);
  });
  it("explains a bad call so the agent can fix it", async () => {
    for (const [name, args] of [["get_bargaining_lines", { trick: "magic" }], ["get_bargaining_lines", { trick: "hurry", offer: -5 }], ["get_bargaining_lines", { trick: "hurry", offer: "3200" }], ["check_bill", {}], ["check_bill", { items: "x", total: 5 }]] as const) expect((await call(name, args)).isError).toBe(true);
    expect((await ask("tools/call", { name: "set_price", arguments: {} })).error.code).toBe(-32602);
    expect((await ask("prompts/get")).error.code).toBe(-32601);
  });
  it("refuses broken, empty and huge requests", async () => {
    expect((await send("{")).status).toBe(400);
    expect((await send("null")).status).toBe(400);
    expect((await send([])).status).toBe(400);
    expect((await send({ jsonrpc: "2.0", id: null, method: "ping" })).status).toBe(400);
    expect((await send("x".repeat(40_000))).status).toBe(413);
  });
});
