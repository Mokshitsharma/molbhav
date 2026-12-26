/** Puts the price agent live on Sarvam Managed Agents, or updates it. Saves its ID for the app. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { PRICE_AGENT } from "../src/lib/sarvam/price-agent";

const FILE = "src/lib/sarvam/price-agent.json", BASE = "https://chat.sarvamclaw.sarvam.ai";

async function call(method: string, path: string, body?: object) {
  const res = await fetch(BASE + path, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${process.env.SARVAM_API_KEY}`, "X-Panja-Origin": "managed_agents", "Content-Type": "application/json" },
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`), { status: res.status });
  return text ? JSON.parse(text) : {};
}

async function main() {
  const { name, instructions, settings } = PRICE_AGENT;
  let id: string = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")).id : "";
  // Another account cannot see this agent, so it gets its own.
  if (id) await call("GET", `/v2/agents/${id}`).catch((e) => { if (e.status !== 404 && e.status !== 403) throw e; id = ""; });
  if (id) {
    await call("PUT", `/v1/agents/${id}/instructions`, { data: instructions });
    await call("PATCH", `/v1/agents/${id}/settings`, settings);
  } else {
    id = (await call("POST", "/v2/agents", { name, description: "Finds today's online price of an item for MolBhav buyers.", instructions, settings })).id;
    writeFileSync(FILE, JSON.stringify({ id }, null, 2) + "\n");
  }
  await call("POST", `/v2/agents/${id}/versions`, { note: "npm run price-agent" });
  await call("POST", `/v2/agents/${id}/deploy`, {});
  console.log("live:", id);
}
void main();
