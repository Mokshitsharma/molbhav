import "server-only";
import type { Language } from "@/lib/engine/reply";
import { guard, hedge } from "@/lib/server/guard";
import { sarvam } from "./client";

/** Saaras usually answers in 0.1 to 0.3 s, so this long means a stuck request. */
const HEDGE_MS = 1_200;

/** Saaras v4 over REST: clips up to 30 seconds. */
export async function transcribe(audio: Blob, lang: Language, item: string): Promise<string> {
  const contentType = audio.type.split(";")[0] || "audio/webm";
  const ext = contentType.includes("mp4") ? "mp4" : contentType.includes("wav") ? "wav" : contentType.includes("mpeg") ? "mp3" : contentType.includes("ogg") ? "ogg" : "webm";
  const data = Buffer.from(await audio.arrayBuffer());
  const res = await guard("stt", () => hedge((abortSignal) => sarvam().speechToText.transcribe(
    {
      file: { data, filename: `turn.${ext}`, contentType },
      model: "saaras:v4",
      // codemix keeps English words in English and writes spoken numbers as digits.
      mode: lang === "hinglish" ? "codemix" : "transcribe",
      language_code: lang === "en" ? "en-IN" : "hi-IN",
      keyterms: [item.slice(0, 64)],
    },
    { timeoutInSeconds: 12, maxRetries: 0, abortSignal },
  ), HEDGE_MS));
  return res.transcript.trim();
}
