import { hasKey } from "@/lib/sarvam/client";
import { speak } from "@/lib/sarvam/tts";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import type { SpeechTicket } from "@/lib/server/session";
import { open } from "@/lib/server/token";

export const maxDuration = 30;

const cache = new Map<string, Uint8Array<ArrayBuffer>>();
const MAX_CACHED = 60;
const HEADERS = { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=300" };

/** Only speaks lines this server signed, so it cannot be used as a free TTS proxy. */
export async function GET(req: Request) {
  if (limited(req, "speak", 80, 1000)) return fail("rate_limited");
  const ticket = open<SpeechTicket>("speech", new URL(req.url).searchParams.get("t") ?? "");
  if (!ticket) return fail("expired");

  const id = `${ticket.keeper}|${ticket.lang}|${ticket.text}`;
  const hit = cache.get(id);
  if (hit) return new Response(hit, { headers: { ...HEADERS, "X-Cache": "hit" } });
  if (!hasKey()) return fail("not_configured");

  try {
    const chunks: Uint8Array[] = [];
    const audio = (await speak(ticket)).pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, out) {
          chunks.push(chunk);
          out.enqueue(chunk);
        },
        flush() {
          if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
          cache.set(id, new Uint8Array(Buffer.concat(chunks)));
        },
      }),
    );
    return new Response(audio, { headers: { ...HEADERS, "X-Cache": "miss" } });
  } catch (e) {
    return fail(sarvamFailure("tts", e));
  }
}
