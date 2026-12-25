/**
 * Keeps one slow or failing Sarvam service from dragging every visitor down.
 * State is per server instance, like the rate limits.
 */
const FAILS_TO_OPEN = 5;
const COOLDOWN_MS = 10_000;
const MAX_IN_FLIGHT = 100;

interface Circuit { fails: number; openUntil: number; inFlight: number }
const circuits = new Map<string, Circuit>();

/** Thrown at once, without calling the service. */
export class Overloaded extends Error {}

/** Rate limits, server errors, timeouts and dropped connections. Our own bad requests do not count. */
function isOutage(e: unknown): boolean {
  if (e instanceof SyntaxError || (e instanceof Error && e.name === "ZodError")) return false;
  const status = (e as { statusCode?: unknown } | null)?.statusCode;
  return typeof status !== "number" || status === 429 || status >= 500;
}

/** Circuit breaker: after 5 failures in a row, fail fast for 10 s, then let one call test the water. */
export async function guard<T>(service: string, run: () => Promise<T>): Promise<T> {
  const c = circuits.get(service) ?? { fails: 0, openUntil: 0, inFlight: 0 };
  circuits.set(service, c);
  if (Date.now() < c.openUntil || c.inFlight >= MAX_IN_FLIGHT) throw new Overloaded(service);
  if (c.fails >= FAILS_TO_OPEN) c.openUntil = Date.now() + COOLDOWN_MS;
  c.inFlight++;
  try {
    const value = await run();
    c.fails = 0;
    c.openUntil = 0;
    return value;
  } catch (e) {
    if (!isOutage(e)) c.fails = c.openUntil = 0;
    else if (++c.fails >= FAILS_TO_OPEN) c.openUntil = Date.now() + COOLDOWN_MS;
    throw e;
  } finally {
    c.inFlight--;
  }
}

/** If the first try is unusually slow, start a second and take whichever answers first. */
export function hedge<T>(run: (signal: AbortSignal) => Promise<T>, afterMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = new AbortController();
    let waiting = 1;
    const attempt = () =>
      run(stop.signal).then(
        (v) => { clearTimeout(timer); resolve(v); stop.abort(); },
        (e) => { clearTimeout(timer); if (--waiting === 0) reject(e); },
      );
    const timer = setTimeout(() => { waiting++; void attempt(); }, afterMs);
    void attempt();
  });
}
