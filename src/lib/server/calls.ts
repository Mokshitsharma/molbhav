import { getCache } from "@vercel/functions";
import { open } from "./token";
import type { Session } from "./session";

/**
 * During a voice agent call the deal moves between Sarvam and this server, and
 * the page cannot see it. So the latest sealed deal waits here for ten minutes.
 * It stays encrypted, and holds no audio. If the cache is down the call goes on
 * and only the price tag stops moving.
 */
const TTL = 10 * 60;
const calls = () => getCache({ namespace: "calls" });

export async function keepDeal(id: string, token: string): Promise<void> {
  await calls().set(id, token, { ttl: TTL }).catch(() => console.error("[calls] not kept"));
}

export async function latestDeal(id: string): Promise<{ token: string; session: Session } | null> {
  const token = await calls().get(id).catch(() => null);
  const session = typeof token === "string" ? open<Session>("deal", token) : null;
  return session ? { token: token as string, session } : null;
}
