import { z } from "zod";
import { formTarget, sendFeedback } from "@/lib/server/feedback";
import { fail, limited } from "@/lib/server/http";

const Body = z.object({ rating: z.number().int().min(1).max(10), liked: z.string().trim().max(500), improve: z.string().trim().max(500) });

/** Passes a visitor's rating and comments to the Google Form. Nothing is kept here. */
export async function POST(req: Request) {
  if (limited(req, "feedback", 3, 10)) return fail("rate_limited");
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("bad_request");
  const to = formTarget(process.env.FEEDBACK_FORM);
  if (!to) return fail("not_configured");
  const sent = await sendFeedback(to, body.data).catch(() => false);
  if (!sent) console.error("[feedback] the form did not accept the answer");
  return sent ? Response.json({ ok: true }) : fail("upstream");
}
