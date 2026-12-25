import "server-only";
import { SarvamAIClient } from "sarvamai";

// SARVAM_BASE_URL points the load test at a stand-in, so it spends no credits.
let client: SarvamAIClient | null = null;

export function sarvam(): SarvamAIClient {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set");
  return (client ??= new SarvamAIClient({ apiSubscriptionKey: key, baseUrl: process.env.SARVAM_BASE_URL || undefined }));
}

export const hasKey = () => Boolean(process.env.SARVAM_API_KEY);
