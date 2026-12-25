"use client";

import { useEffect, useRef, useState } from "react";
import { codeOf, errorText, post, type Filled } from "@/lib/client/api";
import { preparePhoto } from "@/lib/client/image";
import { startRecording, type Recording } from "@/lib/client/recorder";
import type { Language } from "@/lib/engine/languages";

/** Say the deal (Dictate) or photograph the price tag (Gemma 4) instead of typing it. */
export function QuickFill({ lang, onFill }: { lang: Language; onFill: (f: Filled) => void }) {
  const [phase, setPhase] = useState<"idle" | "listening" | "thinking">("idle");
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const recording = useRef<Recording | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const opening = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; recording.current?.cancel(); };
  }, []);

  async function send(path: string, fill: (f: FormData) => Promise<void> | void) {
    setPhase("thinking");
    setNote(null);
    try {
      const form = new FormData();
      await fill(form);
      const r = await post<Filled>(path, () => form, undefined, false);
      if (!alive.current) return;
      if (!r.item && !r.quoted && !r.target) throw "nothing_found";
      onFill(r);
      setNote({ text: `${r.text ? `I heard: “${r.text}” ` : ""}Check the boxes below before you start.`, bad: false });
    } catch (e) {
      if (alive.current) setNote({ text: errorText(codeOf(e)), bad: true });
    } finally {
      if (alive.current) setPhase("idle");
    }
  }

  async function finish() {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    const { audio, spoke } = await rec.stop();
    if (!alive.current) return;
    if (spoke) return void send("/api/brief", (f) => { f.set("audio", audio, "brief"); f.set("lang", lang); });
    setPhase("idle");
    setNote({ text: errorText("silence"), bad: true });
  }
  async function talk() {
    if (phase === "listening") return finish();
    if (phase === "thinking" || opening.current) return;
    opening.current = true;
    setNote(null);
    try {
      const rec = await startRecording(() => void finish());
      if (!alive.current) return rec.cancel();
      recording.current = rec;
      setPhase("listening");
    } catch (e) {
      setNote({ text: errorText(typeof e === "string" ? e : "unsupported"), bad: true });
    } finally {
      opening.current = false;
    }
  }

  const button = "rounded-xl border-2 px-3 py-2.5 text-left font-semibold disabled:opacity-60";
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={talk} disabled={phase === "thinking"} className={`${button} ${phase === "listening" ? "border-chilli bg-chilli text-white" : "border-teal bg-white text-teal"}`}>
          {phase === "listening" ? "Listening… tap when done" : "Say your deal"}
          <span className="block text-xs leading-snug font-normal">Item, their price, your price</span>
        </button>
        <button type="button" onClick={() => picker.current?.click()} disabled={phase !== "idle"} className={`${button} border-teal bg-white text-teal`}>
          Photo of the price tag
          <span className="block text-xs leading-snug font-normal">Fills the item and price</span>
        </button>
      </div>
      <input ref={picker} type="file" accept="image/*" className="hidden" aria-hidden tabIndex={-1} onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void send("/api/look", async (f) => f.set("file", await preparePhoto(file), "tag.jpg"));
      }} />
      <p role="status" className={`text-sm ${phase === "thinking" || note ? "mt-2" : ""} ${note?.bad ? "text-chilli" : "text-ink/80"}`}>{phase === "thinking" ? "Reading…" : note?.text}</p>
    </div>
  );
}
