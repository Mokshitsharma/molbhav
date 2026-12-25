import { publicView } from "@/lib/engine/engine";
import { latestDeal } from "@/lib/server/calls";
import { fail, limited } from "@/lib/server/http";
import type { Session } from "@/lib/server/session";
import { open } from "@/lib/server/token";

/** Where does the deal in this call stand? The page asks after each spoken line. */
export async function POST(req: Request) {
  if (limited(req, "call-state", 90, 1500)) return fail("rate_limited");
  const { token } = (await req.json().catch(() => ({}))) as { token?: unknown };
  const first = typeof token === "string" ? open<Session>("deal", token) : null;
  if (!first) return fail("expired");
  const now = first.call ? await latestDeal(first.call) : null;
  return Response.json({ token: now?.token ?? token, view: publicView((now?.session ?? first).deal) });
}
