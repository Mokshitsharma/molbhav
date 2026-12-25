import { LANGUAGES, type Language } from "@/lib/engine/languages";
import { hasKey } from "@/lib/sarvam/client";
import { readBrief } from "@/lib/sarvam/dictate";
import { fail, limited, sarvamFailure } from "@/lib/server/http";

export const maxDuration = 30;
const MAX_AUDIO = 2 * 1024 * 1024;

/** One spoken sentence fills the form. The clip is not stored. */
export async function POST(req: Request) {
  if (limited(req, "brief", 8, 60)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO + 64 * 1024) return fail("too_large");
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  const lang = form?.get("lang");
  if (!(audio instanceof Blob) || !LANGUAGES.includes(lang as Language)) return fail("bad_request");
  if (audio.size > MAX_AUDIO) return fail("too_large");
  if (!hasKey()) return fail("not_configured");
  try {
    return Response.json(await readBrief(audio, lang as Language));
  } catch (e) {
    return fail(sarvamFailure("dictate", e));
  }
}
