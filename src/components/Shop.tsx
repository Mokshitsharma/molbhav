"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatRupees } from "@/lib/engine/numbers";
import type { PublicView } from "@/lib/engine/engine";
import { Player } from "@/lib/client/player";
import { startRecording, type MicError, type Recording } from "@/lib/client/recorder";
import { Keeper } from "./Keeper";

const SAMPLE = { item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish" } as const;

type Phase = "ready" | "listening" | "thinking" | "speaking";
interface Line { who: "buyer" | "shopkeeper"; text: string }
interface TurnLog {
  stt: number | null; intent: number | null; engine: number | null; phrase: number | null;
  firstAudio: number | null;
  note: string;
}

const PHASE_TEXT: Record<Phase, string> = {
  ready: "Tap and talk",
  listening: "Listening… tap when done",
  thinking: "Thinking…",
  speaking: "Speaking… tap to interrupt",
};

const ERRORS: Record<string, string> = {
  denied: "Microphone is blocked. Allow it in your browser settings, or type below.",
  no_mic: "No microphone found. Type your line below.",
  unsupported: "This browser cannot record. Type your line below.",
  silence: "I didn't hear anything. Tap and speak again, or type below.",
  rate_limited: "Too many turns in a short time. Wait a minute and try again.",
  expired: "This deal has expired. Start a new one.",
  too_large: "That recording is too long. Try a shorter line.",
  no_credits: "Voice credits have run out. Typing still works.",
  not_configured: "Voice is not set up on this server. Typing still works.",
  busy: "The voice service is busy. Try again, or type below.",
  no_voice: "Voice could not play, so please read the reply.",
};
const errorText = (code: string) => ERRORS[code] ?? "Something went wrong. Try again, or type below.";

export function Shop() {
  const [view, setView] = useState<PublicView | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [log, setLog] = useState<TurnLog[]>([]);
  const [starting, setStarting] = useState(false);

  const token = useRef("");
  const player = useRef<Player | null>(null);
  const recording = useRef<Recording | null>(null);
  const busy = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    recording.current?.cancel();
    player.current?.stop();
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [lines, error]);

  const speak = useCallback((ticket: string, endedAt: number | null) => {
    void player.current?.play(ticket, {
      start: () => {
        setPhase("speaking");
        if (endedAt === null) return;
        const firstAudio = Math.round(performance.now() - endedAt);
        setLog((l) => l.map((t, i) => (i === l.length - 1 ? { ...t, firstAudio } : t)));
      },
      end: (ok) => {
        setPhase("ready");
        if (!ok) setError("no_voice");
      },
    });
  }, []);

  async function start() {
    if (starting) return;
    setStarting(true);
    setError(null);
    player.current ??= new Player();
    player.current.unlock();
    try {
      const res = await fetch("/api/session", { method: "POST", body: JSON.stringify(SAMPLE) });
      const data = await res.json();
      if (!res.ok) throw data.error;
      token.current = data.token;
      setLines([{ who: "shopkeeper", text: data.reply }]);
      setLog([]);
      setPhase("ready");
      setView(data.view);
      speak(data.speech, null);
    } catch (e) {
      setError(typeof e === "string" ? e : "network");
    } finally {
      setStarting(false);
    }
  }

  async function send(part: { audio: Blob } | { text: string }) {
    const endedAt = performance.now();
    player.current?.stop();
    setPhase("thinking");
    setError(null);
    const form = new FormData();
    form.set("token", token.current);
    if ("audio" in part) form.set("audio", part.audio, "turn");
    else form.set("text", part.text);
    try {
      const res = await fetch("/api/turn", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw data.error;
      if (!data.heard) throw "silence";
      token.current = data.token;
      setLines((l) => [...l, { who: "buyer", text: data.transcript }, { who: "shopkeeper", text: data.reply }]);
      setView(data.view);
      const d = data.debug;
      const note = `${d.intent}${d.tactic === "none" ? "" : ` + ${d.tactic}`} (${d.intentBy}), reply by ${d.replyBy}${d.rejected ? ` [${d.rejected}]` : ""}`;
      setLog((l) => [...l, { ...data.ms, firstAudio: null, note }]);
      setPhase("ready");
      speak(data.speech, endedAt);
      return true;
    } catch (e) {
      setError(typeof e === "string" ? e : "network");
      setPhase("ready");
      return false;
    }
  }

  async function finish() {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    const { audio, spoke } = await rec.stop();
    if (!spoke) {
      setPhase("ready");
      setError("silence");
      return;
    }
    await send({ audio });
  }

  async function mic() {
    if (phase === "listening") return finish();
    if (phase === "thinking" || busy.current) return;
    busy.current = true;
    player.current?.stop();
    setError(null);
    try {
      recording.current = await startRecording(() => void finish());
      setPhase("listening");
    } catch (e) {
      setPhase("ready");
      setError(typeof e === "string" ? (e as MicError) : "unsupported");
    } finally {
      busy.current = false;
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || phase === "thinking" || phase === "listening") return;
    setDraft("");
    if (!(await send({ text }))) setDraft(text);
  }

  if (!view) {
    return (
      <Frame>
        <section className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-8 text-center">
          <div className="h-36"><Keeper mood="idle" /></div>
          <div>
            <h1 className="font-display text-4xl leading-tight font-extrabold text-balance">Practise the bargain before you pay</h1>
            <p className="mx-auto mt-3 max-w-xs text-ink/75">Talk to Sunita didi in Hindi or Hinglish and bring her price down.</p>
          </div>
          <div className="tag w-full max-w-xs px-6 py-4 text-left">
            <p className="text-sm font-semibold">Sample quote: {SAMPLE.item}</p>
            <p className="mt-1 flex items-baseline justify-between">
              <span>She asks <b className="font-display text-2xl">{formatRupees(SAMPLE.askingPrice)}</b></span>
              <span>Your target <b>{formatRupees(SAMPLE.targetPrice)}</b></span>
            </p>
          </div>
          <button onClick={start} disabled={starting} className="btn w-full max-w-xs py-4 text-xl">
            {starting ? "Opening the shop…" : "Bargain now"}
          </button>
          {error && <p role="alert" className="text-chilli">{errorText(error)}</p>}
          <p className="max-w-xs text-xs text-ink/70">
            Your voice is sent to Sarvam AI for processing. This app does not store recordings. Prices here are for practice, not market rates.
          </p>
        </section>
      </Frame>
    );
  }

  const over = view.status !== "open";
  return (
    <Frame>
      <section className="flex items-end justify-between gap-3 px-5 pt-3">
        <div className="h-32 shrink-0"><Keeper mood={phase === "ready" ? "idle" : phase} /></div>
        <div className="tag mb-4 px-5 py-3 text-right" aria-live="polite">
          <p className="text-xs font-semibold">{view.item}</p>
          <p className="font-display text-4xl leading-none font-extrabold">{formatRupees(view.currentPrice)}</p>
          <p className="mt-1 text-xs">
            {view.currentPrice < view.askingPrice && <s className="mr-2 opacity-70">{formatRupees(view.askingPrice)}</s>}
            target {formatRupees(view.targetPrice)}
          </p>
        </div>
      </section>

      <section className="counter px-5 py-3">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>{view.shopkeeperName}&apos;s patience</span>
          <span>{view.patience} of {view.maxPatience}</span>
        </div>
        <div className="mt-1.5 flex gap-1" role="meter" aria-label="Patience" aria-valuemin={0} aria-valuemax={view.maxPatience} aria-valuenow={view.patience}>
          {Array.from({ length: view.maxPatience }, (_, i) => (
            <span key={i} className={`h-2.5 flex-1 rounded-sm transition-colors ${i < view.patience ? (view.patience <= 2 ? "bg-chilli-light" : "bg-marigold") : "bg-white/20"}`} />
          ))}
        </div>
      </section>

      <section className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-4" aria-label="Conversation" aria-live="polite">
        {lines.map((l, i) => (
          <p key={i} className={`w-fit max-w-[85%] rounded-2xl px-4 py-2.5 ${l.who === "buyer" ? "ml-auto rounded-br-sm bg-teal text-white" : "rounded-bl-sm bg-white"}`}>
            <span className="sr-only">{l.who === "buyer" ? "You: " : `${view.shopkeeperName}: `}</span>
            {l.text}
          </p>
        ))}
        {error && <p role="alert" className="rounded-lg bg-chilli/10 px-4 py-2 text-sm text-chilli">{errorText(error)}</p>}
        <div ref={end} />
      </section>

      <footer className="border-t border-ink/10 bg-cloth px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {over ? (
          <div className="py-2 text-center">
            <p className="font-display text-2xl font-extrabold">
              {view.finalPrice !== null ? `Deal at ${formatRupees(view.finalPrice)}` : view.status === "buyer_left" ? "You walked away" : `${view.shopkeeperName} ended the talk`}
            </p>
            <p className="mb-3 text-ink/75">
              {view.practiceSavings !== null ? `Practice savings: ${formatRupees(view.practiceSavings)}` : "No deal this time."}
            </p>
            <button onClick={start} disabled={starting} className="btn w-full py-3 text-lg">Try again</button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-1.5">
              <button onClick={mic} disabled={phase === "thinking"} aria-label={PHASE_TEXT[phase]} className={`mic ${phase === "listening" ? "mic-live" : ""}`}>
                <svg viewBox="0 0 24 24" className="size-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  {phase === "listening" ? <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" /> : (
                    <><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>
                  )}
                </svg>
              </button>
              <p className="text-sm font-semibold" role="status">{PHASE_TEXT[phase]}</p>
            </div>
            <form onSubmit={submit} className="mt-2 flex gap-2">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} aria-label="Type your line" placeholder="Or type: 3500 mein de do"
                className="min-w-0 flex-1 rounded-lg border border-ink/25 bg-white px-3 py-2.5 text-base" />
              <button disabled={!draft.trim() || phase === "thinking" || phase === "listening"} className="btn px-5">Say</button>
            </form>
          </>
        )}
        <Debug log={log} />
      </footer>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col bg-cloth shadow-2xl">
      <header className="shrink-0">
        <div className="awning" />
        <p className="signboard py-1.5 text-center font-display text-2xl font-extrabold">मोलभाव <span className="text-marigold">MolBhav</span></p>
      </header>
      {children}
    </main>
  );
}

const pick = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(xs.length * p) - 1)];

function Debug({ log }: { log: TurnLog[] }) {
  if (!log.length) return null;
  const first = log.map((t) => t.firstAudio).filter((x): x is number => x !== null);
  const cell = (n: number | null) => (n === null ? "–" : n);
  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-ink/70">Measured latency (ms)</summary>
      <div className="mt-2 max-h-40 overflow-auto">
        <table className="w-full text-right tabular-nums">
          <thead><tr>{["Turn", "Saaras", "Intent", "Engine", "Phrase", "First audio"].map((h) => <th key={h} className="font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {log.map((t, i) => (
              <tr key={i} title={t.note}><td>{i + 1}</td><td>{cell(t.stt)}</td><td>{cell(t.intent)}</td><td>{cell(t.engine)}</td><td>{cell(t.phrase)}</td><td>{cell(t.firstAudio)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1">{first.length ? `End of your turn to first audio: p50 ${pick(first, 0.5)}, p95 ${pick(first, 0.95)} (${first.length} turns)` : "No audio measured yet."}</p>
        <p className="mt-1">Last turn: {log[log.length - 1].note}</p>
      </div>
    </details>
  );
}
