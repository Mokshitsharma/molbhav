import { readTag } from "@/lib/sarvam/chat";
import { hasKey } from "@/lib/sarvam/client";
import { fail, limited, sarvamFailure } from "@/lib/server/http";

export const maxDuration = 30;
const MAX_FILE = 2 * 1024 * 1024;

/** A photo of the product or its price tag fills the form. Not stored. */
export async function POST(req: Request) {
  if (limited(req, "look", 5, 30)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE + 64 * 1024) return fail("too_large");
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof Blob)) return fail("bad_request");
  if (file.size > MAX_FILE) return fail("too_large");
  const data = Buffer.from(await file.arrayBuffer());
  // The page always sends a JPEG. Trust the bytes, not the declared type.
  if (data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return fail("bad_photo");
  if (!hasKey()) return fail("not_configured");
  try {
    const { item, price } = await readTag(data);
    return Response.json({ item, quoted: price, target: null });
  } catch (e) {
    return fail(sarvamFailure("look", e));
  }
}
