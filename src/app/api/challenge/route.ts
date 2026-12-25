import { publicChallenge, type Challenge } from "@/lib/engine/challenge";
import { fail, limited } from "@/lib/server/http";
import { open } from "@/lib/server/token";

/** Opens a "Beat my bargain" link: the item, the shopkeeper and the result to beat. */
export async function POST(req: Request) {
  if (limited(req, "challenge", 30, 300)) return fail("rate_limited");
  const { token } = (await req.json().catch(() => ({}))) as { token?: unknown };
  const c = typeof token === "string" && token.length < 4_000 ? open<Challenge>("challenge", token) : null;
  return c ? Response.json(publicChallenge(c)) : fail("expired");
}
