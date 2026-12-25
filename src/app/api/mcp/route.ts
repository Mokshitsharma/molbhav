import { callTool, TOOLS } from "@/lib/server/connector";
import { limited } from "@/lib/server/http";

/** Newest first. Every one of them works the same way for these two tools. */
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MAX_BODY = 32 * 1024;

type Id = string | number | null;
const answer = (id: Id, result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
const refuse = (id: Id, code: number, message: string, status = 200) => Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status });

/**
 * MolBhav's connector for Sarvam Cowork: MCP over HTTP, with no sign-in and no session.
 * Set-up steps are in cowork/README.md. There is no GET, so a client that asks for a stream gets 405.
 */
export async function POST(req: Request) {
  // Cowork users share an address, so the limit is loose. Nothing here costs credits.
  if (limited(req, "mcp", 120, 5000)) return refuse(null, -32000, "Too many requests. Try again in a minute.", 429);
  const body = await req.text();
  if (body.length > MAX_BODY) return refuse(null, -32600, "Request too large", 413);
  let msg: { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: Record<string, unknown> } | null;
  try {
    msg = JSON.parse(body);
  } catch {
    return refuse(null, -32700, "Parse error", 400);
  }
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return refuse(null, -32600, "Invalid request", 400);
  // A notification has no id and gets no answer.
  if (msg.id === undefined) return new Response(null, { status: 202 });
  if (typeof msg.id !== "string" && typeof msg.id !== "number") return refuse(null, -32600, "Invalid request", 400);
  const { id, method, params } = msg as { id: Id; method: string; params?: Record<string, unknown> };

  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return answer(id, {
      protocolVersion: typeof asked === "string" && VERSIONS.includes(asked) ? asked : VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: { name: "molbhav", title: "MolBhav", version: "1.0.0" },
      instructions: "Helps people in India bargain politely. Never suggest a price: use only what the user says they can pay, and only numbers printed on their bill.",
    });
  }
  if (method === "ping") return answer(id, {});
  if (method === "tools/list") return answer(id, { tools: TOOLS });
  if (method === "tools/call") {
    const result = callTool(params?.name, params?.arguments);
    return result ? answer(id, result) : refuse(id, -32602, "Unknown tool");
  }
  return refuse(id, -32601, "Method not found");
}
