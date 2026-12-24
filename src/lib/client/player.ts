const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

/** One audio element for the whole visit, so a single tap unlocks playback. */
export class Player {
  private el = new Audio();
  private turn = 0;
  private url: string | null = null;

  /** Call inside a tap. */
  unlock() {
    this.el.src = SILENCE;
    void this.el.play().catch(() => {});
  }

  async play(ticket: string, on: { start: () => void; end: (ok: boolean) => void }) {
    this.stop();
    const mine = this.turn;
    const live = () => mine === this.turn;
    const src = `/api/speak?t=${encodeURIComponent(ticket)}`;
    // Safari expects byte-range replies for streamed audio, so give it a whole file.
    const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iphone|ipad/i.test(navigator.userAgent);
    try {
      if (safari) {
        const res = await fetch(src);
        if (!res.ok) throw new Error();
        const blob = await res.blob();
        if (!live()) return;
        this.url = URL.createObjectURL(blob);
      }
      this.el.src = this.url ?? src;
      this.el.onplaying = () => live() && on.start();
      this.el.onended = () => live() && on.end(true);
      this.el.onerror = () => live() && on.end(false);
      await this.el.play();
    } catch {
      if (live()) on.end(false);
    }
  }

  stop() {
    this.turn++;
    this.el.pause();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }
}
