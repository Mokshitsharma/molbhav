import "server-only";
import type { SarvamAI } from "sarvamai";
import type { SpeechTicket } from "@/lib/server/session";
import { guard } from "@/lib/server/guard";
import { sarvam } from "./client";

const VOICES: Record<SpeechTicket["keeper"], { speaker: SarvamAI.TextToSpeechSpeaker; pace: number }> = {
  friendly: { speaker: "roopa_hi_market", pace: 1 },
  stubborn: { speaker: "ashok_hi_character", pace: 0.95 },
  fast: { speaker: "tarun_hi_sales", pace: 1.2 },
  whisper: { speaker: "sanchita_hi_assistant", pace: 1 },
};

/** Bulbul v4 Flash over HTTP streaming, so playback can start before synthesis ends. */
export async function speak(t: SpeechTicket): Promise<ReadableStream<Uint8Array>> {
  const res = await guard("tts", () => sarvam().textToSpeech.convertStream(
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
  ));
  const stream = res.stream();
  if (!stream) throw new Error("Empty audio response");
  return stream;
}
