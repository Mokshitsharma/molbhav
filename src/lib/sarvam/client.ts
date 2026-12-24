import "server-only";
import { SarvamAIClient } from "sarvamai";

let client: SarvamAIClient | null = null;

export function sarvam(): SarvamAIClient {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set");
  return (client ??= new SarvamAIClient({ apiSubscriptionKey: key }));
}

export const hasKey = () => Boolean(process.env.SARVAM_API_KEY);
