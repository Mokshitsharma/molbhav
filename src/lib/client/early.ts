import type { EarlyStart } from "./recorder";

/**
 * Asks for the reply during a pause, so it is often ready when the turn ends. Safe to throw away:
 * nothing moves until the page keeps the new token.
 */
export class EarlyReply<T> implements EarlyStart {
  private now: { stop: AbortController; reply: Promise<T>; data: T | null } | null = null;
  constructor(
    private ask: (audio: Blob, signal: AbortSignal) => Promise<T>,
    /** Runs once the reply is in, for example to load its voice. */
    private ready: (data: T) => void,
    private finished: (data: T) => boolean,
  ) {}

  pause(audio: Blob) {
    this.resume();
    const stop = new AbortController();
    const mine = { stop, reply: this.ask(audio, stop.signal), data: null as T | null };
    this.now = mine;
    mine.reply.then((data) => {
      if (this.now !== mine) return;
      mine.data = data;
      this.ready(data);
    }).catch(() => {});
  }
  resume() {
    this.now?.stop.abort();
    this.now = null;
  }
  settled() {
    return Boolean(this.now?.data && this.finished(this.now.data));
  }
  /** The reply that was started, or null if there is none or it failed. */
  async take(): Promise<T | null> {
    const mine = this.now;
    if (!mine) return null;
    const data = await mine.reply.catch(() => null);
    if (this.now === mine) this.now = null;
    return data;
  }
}
