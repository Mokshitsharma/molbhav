import "server-only";
import { waitUntil } from "@vercel/functions";
import { SarvamAIError } from "sarvamai";
import { checkOffers, type FoundPage, type Offer } from "@/lib/engine/market";
import { guard } from "@/lib/server/guard";
import live from "./price-agent.json";

const BASE = "https://chat.sarvamclaw.sarvam.ai";
const POLL_MS = 700;
/** The page stops waiting after 20 s. */
const GIVE_UP_MS = 17_000;

/** Managed Agents have their own address and sign-in, so the Sarvam SDK does not cover them. */
export async function agentCall<T = Record<string, unknown>>(method: string, path: string, body?: object, ms = 8_000): Promise<T> {
  const res = await fetch(BASE + path, {
    method, signal: AbortSignal.timeout(ms), body: body && JSON.stringify(body),
    headers: { Authorization: `Bearer ${process.env.SARVAM_API_KEY}`, "X-Panja-Origin": "managed_agents", ...(body && { "Content-Type": "application/json" }) },
  });
  const text = await res.text();
  if (!res.ok) throw new SarvamAIError({ message: `agents ${method} ${res.status} ${text.slice(0, 200)}`, statusCode: res.status });
  return (text ? JSON.parse(text) : {}) as T;
}

interface Turn { structuredOutput?: unknown; output?: { parts?: { toolName?: string; output?: { results?: unknown } }[] }[] }

/** The pages the agent's searches really returned. */
export function pagesOf(turn: Turn): FoundPage[] {
  const pages: FoundPage[] = [];
  for (const m of turn.output ?? []) for (const p of m.parts ?? []) {
    if (p.toolName !== "web_search" || !Array.isArray(p.output?.results)) continue;
    for (const r of p.output.results as { url?: unknown; title?: unknown; highlights?: unknown }[]) {
      if (typeof r?.url === "string") pages.push({ url: r.url, title: String(r.title ?? ""), text: Array.isArray(r.highlights) ? r.highlights.join("\n") : "" });
    }
  }
  return pages;
}

/** Asks the agent for online prices. It is told the item's name and nothing else. */
export function findOffers(item: string): Promise<Offer[]> {
  return guard("agents", async () => {
    const end = Date.now() + GIVE_UP_MS;
    const { id } = await agentCall<{ id: string }>("POST", "/v1/conversations", { agentId: live.id });
    const talk = `/v1/conversations/${encodeURIComponent(id)}`;
    try {
      const { responseId } = await agentCall<{ responseId: string }>("POST", "/v1/responses", {
        id, stream: false, message: { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: item }] },
      });
      const turn = `${talk}/responses/${encodeURIComponent(responseId)}`;
      for (;;) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const { status } = await agentCall<{ status: string }>("GET", `${turn}/status`);
        if (status === "completed") break;
        if (status !== "in_progress" || Date.now() > end) throw new Error(`price agent: ${status}`);
      }
      const done = await agentCall<Turn>("GET", turn);
      return checkOffers(done.structuredOutput, pagesOf(done));
    } finally {
      // The search is not needed again, so it is not kept.
      waitUntil(agentCall("DELETE", talk).catch(() => {}));
    }
  });
}
