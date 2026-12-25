import { request } from "./api";

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const FILLERS = 3;
/** Audio normally starts within a second, so this long means a dead connection. */
const STUCK_MS = 3_000;

/** One element for lines and one for "हम्म…", reused so a single tap unlocks both. */
export class Player {
  private el = new Audio();
  private hum = new Audio();
  private turn = 0;
  private url: string | null = null;
  private ready: { ticket: string; loaded: Promise<void> } | null = null;
  private humming: Promise<void> = Promise.resolve();
  private endHum = () => {};
  private hums: string[] = [];
  private nextHum = 0;

  /** Call inside a tap. */
  unlock() {
    for (const a of [this.el, this.hum]) {
      a.src = SILENCE;
      void a.play().catch(() => {});
    }
  }

  /** Fetch the thinking sounds before they are needed. */
  async loadFillers(keeper: string) {
    const files = await Promise.all(Array.from({ length: FILLERS }, (_, i) => fetch(`/voice/${keeper}-${i}.mp3`).then((r) => (r.ok ? r.blob() : null)).catch(() => null)));
    this.hums.forEach((u) => URL.revokeObjectURL(u));
    this.hums = files.filter((b) => b !== null).map((b) => URL.createObjectURL(b));
  }

  /** A short "हम्म…" while the reply is on its way. It carries no answer. */
  filler(onStart: () => void) {
    if (!this.hums.length) return;
    this.humming = new Promise((done) => {
      const timer = setTimeout(done, 1500);
      this.endHum = () => { clearTimeout(timer); done(); };
    });
    this.hum.src = this.hums[this.nextHum++ % this.hums.length];
    this.hum.onplaying = onStart;
    this.hum.onended = this.hum.onerror = this.endHum;
    void this.hum.play().catch(this.endHum);
  }

  /** Start fetching a line without playing it. */
  prepare(ticket: string) {
    this.stopLine();
    const mine = this.turn;
    const src = `/api/speak?t=${encodeURIComponent(ticket)}`;
    // Safari expects byte-range replies for streamed audio, so give it a whole file.
    const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iphone|ipad/i.test(navigator.userAgent);
    const load = async () => {
      if (safari) {
        const res = await request(src, () => ({}));
        if (!res.ok) throw new Error();
        const blob = await res.blob();
        if (mine !== this.turn) return;
        this.url = URL.createObjectURL(blob);
      }
      this.el.onplaying = this.el.onended = this.el.onerror = null;
      this.el.preload = "auto";
      this.el.src = this.url ?? src;
      this.el.load();
    };
    const loaded = load();
    loaded.catch(() => {});
    this.ready = { ticket, loaded };
  }

  async play(ticket: string, on: { start: () => void; end: (ok: boolean) => void }) {
    if (this.ready?.ticket !== ticket) this.prepare(ticket);
    const mine = this.turn;
    const live = () => mine === this.turn;
    try {
      await this.ready!.loaded;
      await this.humming;
      if (!live()) return;
      if (this.el.error) throw new Error();
      const stuck = this.url ? undefined : setTimeout(() => void this.refetch(ticket, mine), STUCK_MS);
      this.el.onplaying = () => { clearTimeout(stuck); if (live()) on.start(); };
      this.el.onended = () => live() && on.end(true);
      this.el.onerror = () => live() && on.end(false);
      this.ready = null;
      // Changing the source in `refetch` rejects this promise; the new source plays on.
      await this.el.play().catch((e) => { if (!this.url) throw e; });
    } catch {
      if (live()) on.end(false);
    }
  }

  /** Get the whole line again over a fresh connection and play that. */
  private async refetch(ticket: string, mine: number) {
    const blob = await fetch(`/api/speak?t=${encodeURIComponent(ticket)}`, { credentials: "omit" }).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    if (!blob || mine !== this.turn || !this.el.paused && this.el.currentTime > 0) return;
    this.url = URL.createObjectURL(blob);
    this.el.src = this.url;
    void this.el.play().catch(() => {});
  }

  /** Drop a line, prepared or playing, and leave the thinking sound alone. */
  private stopLine() {
    this.turn++;
    this.el.pause();
    this.ready = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }

  stop() {
    this.stopLine();
    this.hum.onplaying = null;
    this.hum.pause();
    this.endHum();
  }
}
