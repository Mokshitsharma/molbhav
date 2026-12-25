import "server-only";
import type { SarvamAI } from "sarvamai";
import { isRegional, languageCode, type Regional } from "@/lib/engine/languages";
import type { SpeechTicket } from "@/lib/server/session";
import { guard } from "@/lib/server/guard";
import { sarvam } from "./client";

const VOICES: Record<SpeechTicket["keeper"], { speaker: SarvamAI.TextToSpeechSpeaker; pace: number }> = {
  friendly: { speaker: "roopa_hi_market", pace: 1 },
  stubborn: { speaker: "ashok_hi_character", pace: 0.95 },
  fast: { speaker: "tarun_hi_sales", pace: 1.2 },
  buyer: { speaker: "kavya_hi_conversational", pace: 1.05 },
  whisper: { speaker: "sanchita_hi_assistant", pace: 1 },
};

/** Local voices where Bulbul has them for that kind of person. Others keep the voice above, which also speaks these languages. */
const LOCAL: Record<Regional, Partial<Record<SpeechTicket["keeper"], SarvamAI.TextToSpeechSpeaker>>> = {
  bn: { friendly: "roopa_bn_conversational", stubborn: "bimal_bn_suspense", fast: "arnab_bn_conversation" },
  gu: { friendly: "pooja_gu_conversational", fast: "bhavik_gu_conversation" },
  kn: { friendly: "chaitra_kn_conversation", fast: "chetan_kn_conversation" },
  ml: {},
  mr: { friendly: "ishita_mr_conversational", stubborn: "mukul_mr_stories", fast: "nilesh_mr_conversation" },
  od: {},
  pa: { stubborn: "jaspal_pa_banking", fast: "anand_pa_conversation" },
  ta: { stubborn: "vijay_ta_narration", fast: "aravind_ta_ads" },
  te: { friendly: "pooja_te_conversation", stubborn: "tarun_te_narration" },
};

/** Bulbul v4 Flash over HTTP streaming, so playback can start before synthesis ends. */
export async function speak(t: SpeechTicket): Promise<ReadableStream<Uint8Array>> {
  const res = await guard("tts", () => sarvam().textToSpeech.convertStream(
    {
      text: t.text,
      model: "bulbul:v4-flash",
      language_code: languageCode(t.lang),
      ...VOICES[t.keeper],
      ...(isRegional(t.lang) && LOCAL[t.lang][t.keeper] && { speaker: LOCAL[t.lang][t.keeper] }),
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
