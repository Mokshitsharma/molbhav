import "server-only";
import { isRegional, languageCode, type Language } from "@/lib/engine/languages";
import { guard, hedge } from "@/lib/server/guard";
import { sarvam } from "./client";

/** Saaras usually answers in 0.1 to 0.3 s, so this long means a stuck request. */
const HEDGE_MS = 1_200;

export async function asFile(audio: Blob) {
  const contentType = audio.type.split(";")[0] || "audio/webm";
  const ext = contentType.includes("mp4") ? "mp4" : contentType.includes("wav") ? "wav" : contentType.includes("mpeg") ? "mp3" : contentType.includes("ogg") ? "ogg" : "webm";
  return { data: Buffer.from(await audio.arrayBuffer()), filename: `turn.${ext}`, contentType };
}

/** `english` is a second hearing of the same clip, for languages our own parser cannot read. */
export interface Heard { text: string; english: string | null }

/** Saaras v4 over REST: clips up to 30 seconds. */
export async function transcribe(audio: Blob, lang: Language, item: string): Promise<Heard> {
  const file = await asFile(audio);
  const hear = async (mode: "codemix" | "transcribe" | "translate") => {
    const res = await guard("stt", () => hedge((abortSignal) => sarvam().speechToText.transcribe(
      { file, model: "saaras:v4", mode, language_code: languageCode(lang), keyterms: [item.slice(0, 64)] },
      { timeoutInSeconds: 12, maxRetries: 0, abortSignal },
    ), HEDGE_MS));
    return res.transcript.trim();
  };
  if (isRegional(lang)) {
    const [text, english] = await Promise.all([hear("transcribe"), hear("translate").catch(() => null)]);
    return { text, english };
  }
  // codemix keeps English words in English and writes spoken numbers as digits.
  return { text: await hear(lang === "hinglish" ? "codemix" : "transcribe"), english: null };
}
