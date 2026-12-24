import { readBill } from "@/lib/engine/bill";
import { checkExtract } from "@/lib/sarvam/docai";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { open } from "@/lib/server/token";

/** Only job ids this server sealed can be read, so bills stay private to the uploader. */
export async function POST(req: Request) {
  if (limited(req, "bill-status", 60, 600)) return fail("rate_limited");
  const { job } = (await req.json().catch(() => ({}))) as { job?: unknown };
  const id = typeof job === "string" ? open<string>("bill", job) : null;
  if (!id) return fail("expired");
  try {
    const r = await checkExtract(id);
    if (r.state === "running") return Response.json({ state: "running" });
    if (r.state === "failed") return fail("unreadable");
    const bill = readBill(r.result);
    if (!bill.items.length && !bill.total) return fail("unreadable");
    return Response.json({ state: "done", bill });
  } catch (e) {
    return fail(sarvamFailure("bill-status", e));
  }
}
