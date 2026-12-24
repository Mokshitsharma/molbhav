import "server-only";
import type { SarvamAI } from "sarvamai";
import type { SpeechTicket } from "@/lib/server/session";
import type { ShopkeeperId } from "@/lib/engine/types";
import { sarvam } from "./client";

const VOICES: Record<ShopkeeperId, { speaker: SarvamAI.TextToSpeechSpeaker; pace: number }> = {
  friendly: { speaker: "roopa_hi_market", pace: 1 },
  stubborn: { speaker: "ashok_hi_character", pace: 0.95 },
  fast: { speaker: "tarun_hi_sales", pace: 1.2 },
};

/** Bulbul v4 Flash over HTTP streaming, so playback can start before synthesis ends. */
export async function speak(t: SpeechTicket): Promise<ReadableStream<Uint8Array>> {
  const res = await sarvam().textToSpeech.convertStream(
    {
      text: t.text,
      model: "bulbul:v4-flash",
      language_code: t.lang === "en" ? "en-IN" : "hi-IN",
      ...VOICES[t.keeper],
      enable_preprocessing: true,
      output_audio_codec: "mp3",
      output_audio_bitrate: "64k",
    },
    { timeoutInSeconds: 15, maxRetries: 0 },
  );
  const stream = res.stream();
  if (!stream) throw new Error("Empty audio response");
  return stream;
}
