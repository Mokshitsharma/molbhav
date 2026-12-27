import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * With `npm run dev` nobody has to make a secret: one is made for this run and kept across reloads.
 * A live site gets none, because each of its servers would make a different one.
 */
function localSecret(): string | undefined {
  if (process.env.NODE_ENV !== "development") return undefined;
  const shared = globalThis as { molbhavSecret?: string };
  return (shared.molbhavSecret ??= randomBytes(32).toString("hex"));
}

/**
 * Encrypted, tamper-proof state held by the browser. There is no database, so
 * this is how the hidden floor stays hidden.
 */
function key(): Buffer {
  const secret = process.env.SESSION_SECRET || localSecret();
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
  return createHash("sha256").update(secret).digest();
}

export type TokenKind = "deal" | "speech" | "bill" | "copilot" | "challenge" | "sale";

export function seal(kind: TokenKind, data: unknown, ttlSeconds: number): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(kind));
  const body = JSON.stringify({ exp: Date.now() + ttlSeconds * 1000, data });
  const enc = Buffer.concat([cipher.update(body, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64url");
}

/** Returns null for anything forged, altered, expired or of another kind. */
export function open<T>(kind: TokenKind, token: string): T | null {
  const k = key();
  try {
    const raw = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", k, raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(kind));
    decipher.setAuthTag(raw.subarray(12, 28));
    const body = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const { exp, data } = JSON.parse(body) as { exp: number; data: T };
    return exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}
