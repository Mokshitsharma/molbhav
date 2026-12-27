"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dealFace } from "@/lib/client/face";
import { codeOf, errorText, OUTAGE, post, warmUp, type Line, type Moment, type ReadReply, type SessionReply, type TurnReply } from "@/lib/client/api";
import { soundsFinished } from "@/lib/client/endpoint";
import { meter } from "@/lib/client/meter";
import type { Player } from "@/lib/client/player";
import { startRecording, type Recording } from "@/lib/client/recorder";
import { formatRupees } from "@/lib/engine/numbers";
import { firstOffer, HINGLISH_STARTERS, STARTERS } from "@/lib/engine/starters";
import { Keeper } from "./Keeper";
import { Latency, type TurnLog } from "./Latency";
import { useLang } from "./lang";
import { fill } from "@/lib/engine/languages";
import { Bubble, Frame, SendIcon } from "./ui";
import type { DealWork } from "./Work";

type Phase = "ready" | "listening" | "thinking" | "speaking";
/** A reply started during a pause. Dropped if the buyer keeps talking. */
interface Early { stop: AbortController; reply: Promise<TurnReply>; data: TurnReply | null }

const PHASE_TEXT: Record<Phase, string> = {
  ready: "Tap and talk", listening: "Listening… tap when done", thinking: "Thinking…", speaking: "Speaking… tap to interrupt",
};
/** The pressure Prism hears. "plain" needs no warning. */
const TACTIC_TEXT: Record<string, string> = {
  final_price: "“final price” pressure", quality: "praising quality", loss: "“I am losing money”", rapport: "family talk", hurry: "hurrying you",
};

export function Deal({ first, back, focus, player, onClosed, onQuit, onDemo }: {
  first: SessionReply; /** Set in a replay: the earlier "finals". The last one is where it starts. */ back?: Moment[]; /** What to practise, from earlier deals. */ focus: string | null; player: Player; onClosed: (token: string, moments: Moment[], work: DealWork) => void; onQuit: () => void; onDemo: () => void;
}) {
  const { t } = useLang();
  const [view, setView] = useState(first.view);
  const [phase, setPhase] = useState<Phase>("ready");
  const [lines, setLines] = useState<Line[]>(back?.at(-1)?.lines ?? [{ who: "shopkeeper", text: first.reply }]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [log, setLog] = useState<TurnLog[]>([]);
  const [read, setRead] = useState<ReadReply | null>(null);
  const [lastFinal, setLastFinal] = useState<number | null>(null);
  const [dropped, setDropped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const price = useRef(first.view.currentPrice);
  const token = useRef(first.token);
  const said = useRef(lines);
  const moments = useRef<Moment[]>(back ?? []);
  const recording = useRef<Recording | null>(null);
  const early = useRef<Early | null>(null);
  const humAt = useRef<number | null>(null);
  const opening = useRef(false);
  const alive = useRef(true);
  const count = useRef({ spoken: 0, read: 0 });
  const end = useRef<HTMLDivElement>(null);

  const speak = useCallback((ticket: string, endedAt: number | null) => {
    void player.play(ticket, {
      start: () => {
        count.current.spoken++;
        setPhase("speaking");
        if (endedAt === null) return;
        const firstAudio = Math.round(performance.now() - endedAt);
        setLog((l) => l.map((x, i) => (i === l.length - 1 ? { ...x, firstAudio, firstSound: humAt.current ?? firstAudio } : x)));
      },
      end: (ok) => {
        setPhase("ready");
        if (!ok) setError("no_voice");
      },
    });
  }, [player]);

  /** Prism runs beside the voice, so it never delays the reply. */
  const readSeller = useCallback((from: string) => {
    post<ReadReply>("/api/read", () => JSON.stringify({ token: from }))
      .then((r) => { if (!alive.current || token.current !== from) return;
        setRead(r);
        if (r.ms !== null) count.current.read++;
        if (r.bluff !== null) setLastFinal(Math.round(r.bluff * 100));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    alive.current = true;
    speak(first.speech, null);
    void player.loadFillers(first.view.shopkeeperId);
    readSeller(first.token);
    return () => {
      alive.current = false;
      recording.current?.cancel();
      early.current?.stop.abort();
      player.stop();
    };
  }, [first, player, speak, readSeller]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines, error]);

  type Part = { audio: Blob } | { text: string };
  function ask(part: Part, signal?: AbortSignal) {
    const from = token.current;
    return post<TurnReply>("/api/turn", () => {
      const f = new FormData();
      f.set("token", from);
      if ("audio" in part) f.set("audio", part.audio, "turn");
      else f.set("text", part.text);
      return f;
    }, signal);
  }

  /** Safe to throw away: the deal only moves when the page keeps the new token. */
  function startEarly(audio: Blob) {
    const stop = new AbortController();
    const mine: Early = { stop, reply: ask({ audio }, stop.signal), data: null };
    early.current = mine;
    mine.reply.then((d) => {
      if (early.current !== mine || !alive.current) return;
      mine.data = d;
      if (d.heard) player.prepare(d.speech);
    }).catch(() => {});
  }
  function dropEarly() {
    early.current?.stop.abort();
    early.current = null;
    player.stop();
  }

  async function send(part: Part, endedAt = performance.now()) {
    const started = "audio" in part ? early.current : null;
    humAt.current = null;
    if (!started?.data) player.stop();
    setPhase("thinking");
    setError(null);
    // With the reply already in, its voice is only a moment away.
    if ("audio" in part && !started?.data?.heard) player.filler(() => { humAt.current = Math.round(performance.now() - endedAt); });
    try {
      let data = started && (await started.reply.catch(() => null));
      if (!data?.heard) data = await ask(part);
      early.current = null;
      if (!alive.current) return true;
      if (!data.heard) throw "silence";
      token.current = data.token;
      setRead(null);
      setShowHint(false);
      said.current = [...said.current, { who: "buyer", text: data.transcript }, { who: "shopkeeper", text: data.reply, final: data.saidFinal }];
      setLines(said.current);
      if (data.saidFinal && data.view.status === "open") moments.current = [...moments.current, { price: data.view.currentPrice, token: data.token, lines: said.current }];
      setView(data.view);
      setDropped(data.view.currentPrice < price.current);
      price.current = data.view.currentPrice;
      const d = data.debug;
      const note = `${d.intent}${d.tactic === "none" ? "" : ` + ${d.tactic}`} (${d.intentBy}), reply by ${d.replyBy}${d.rejected ? ` [${d.rejected}]` : ""}${d.guessed ? ", started early on a guess" : ""}`;
      const ms = data.ms;
      setLog((l) => [...l, { ...ms, firstSound: null, firstAudio: null, note, intentBy: d.intentBy, replyBy: d.replyBy, rejected: d.rejected }]);
      setPhase("ready");
      speak(data.speech, endedAt);
      if (data.view.status === "open") readSeller(data.token);
      return true;
    } catch (e) {
      if (!alive.current) return true;
      early.current = null;
      setError(codeOf(e));
      setPhase("ready");
      return false;
    }
  }

  async function finish() {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    const { audio, spoke, lastWordAt } = await rec.stop();
    if (!alive.current) return;
    if (spoke) return void send({ audio }, lastWordAt);
    dropEarly();
    setPhase("ready");
    setError("silence");
  }

  async function mic() {
    if (phase === "listening") return finish();
    if (phase === "thinking" || opening.current) return;
    opening.current = true;
    player.stop();
    setError(null);
    warmUp();
    try {
      const rec = await startRecording(() => void finish(), {
        pause: startEarly,
        resume: dropEarly,
        settled: () => Boolean(early.current?.data && soundsFinished(early.current.data)),
      });
      if (!alive.current || !opening.current) return rec.cancel();
      recording.current = rec;
      setPhase("listening");
    } catch (e) {
      if (!opening.current) return;
      setPhase("ready");
      setError(typeof e === "string" ? e : "unsupported");
    } finally {
      opening.current = false;
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || phase === "thinking") return;
    // Typing takes over from the mic, even while the browser is still asking for permission.
    opening.current = false;
    if (recording.current) {
      recording.current.cancel();
      recording.current = null;
      dropEarly();
    }
    setDraft("");
    if (!(await send({ text }))) setDraft(text);
  }

  const over = view.status !== "open";
  const firstTurn = lines.length === 1 && !back && (phase === "ready" || phase === "speaking");
  /** A replay starts at a bluff the scorecard already named, so there is nothing to guess yet. */
  const knownBluff = Boolean(back) && lines.length === back?.at(-1)?.lines.length;
  const { percent, old, tactic } = meter(Boolean(lines.at(-1)?.final), read, lastFinal);
  return (
    <Frame>
      <section className="stage flex items-end justify-between gap-3 px-5 pt-3">
        <div className="relative h-28 shrink-0">
          <Keeper id={view.shopkeeperId} mood={phase === "ready" ? "idle" : phase} face={dealFace({ status: view.status, final: Boolean(lines.at(-1)?.final), dropped, knownBluff })} />
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-ink/25 bg-white px-2 py-0.5 text-xs font-semibold whitespace-nowrap">{t("AI voice")}</span>
        </div>
        <div className="tag mb-3 px-5 py-2.5 text-right" aria-live="polite">
          <p className="max-w-40 truncate text-xs font-semibold">{view.item}</p>
          <p className="font-display text-4xl leading-none font-medium">{formatRupees(view.currentPrice)}</p>
          <p className="mt-1 text-xs">{view.currentPrice < view.askingPrice && <s className="mr-2 opacity-70">{formatRupees(view.askingPrice)}</s>}{t("target")} {formatRupees(view.targetPrice)}</p>
          {view.quantity && <p className="mt-1 border-t border-ink/10 pt-1 text-xs font-semibold">{t("{n} pieces: {total}", { n: view.quantity.toLocaleString("en-IN"), total: formatRupees(view.currentPrice * view.quantity) })}{view.currentPrice < view.askingPrice && <span className="block text-clay">{t("{amount} saved so far", { amount: formatRupees((view.askingPrice - view.currentPrice) * view.quantity) })}</span>}</p>}
        </div>
      </section>

      <section className="counter grid grid-cols-2 gap-5 px-5 py-2.5 text-sm">
        <div>
          <p className="font-semibold">{t("Patience")}</p>
          <div className="mt-1 flex gap-1" role="meter" aria-label="Patience" aria-valuemin={0} aria-valuemax={view.maxPatience} aria-valuenow={view.patience}>
            {Array.from({ length: view.maxPatience }, (_, i) => (
              <span key={i} className={`h-2.5 flex-1 rounded-sm transition-colors ${i < view.patience ? (view.patience <= 2 ? "bg-clay-light" : "bg-saffron") : "bg-white/20"}`} />
            ))}
          </div>
          <p className="mt-1 text-xs opacity-85">{view.patience} / {view.maxPatience}</p>
        </div>
        {knownBluff ? (
          <div>
            <p className="font-semibold">{t("Bluff meter")}</p>
            <p className="mt-1 leading-tight font-semibold text-saffron">{t("This one was a bluff. What will you say now?")}</p>
          </div>
        ) : <div>
          <p className="flex flex-wrap justify-between gap-x-2 font-semibold"><span>{t("Bluff meter")}</span><span className={`tabular-nums ${old ? "font-normal opacity-85" : ""}`}>{percent === null ? "" : old ? t("Last final: {n}%", { n: percent }) : `${percent}%`}</span></p>
          <div className={`relative mt-1 h-2.5 rounded-sm bg-gradient-to-r from-clay-light via-saffron to-[#7fd08a] transition-opacity ${percent === null ? "opacity-30" : old ? "opacity-45" : ""}`} role="meter" aria-label="Estimated chance that this final price is a bluff" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}>
            {percent !== null && <span className="absolute -top-1 h-4.5 w-1.5 -translate-x-1/2 rounded-full bg-white ring-2 ring-ink transition-[left] duration-500" style={{ left: `${percent}%` }} />}
          </div>
          <p className="mt-1 text-xs min-h-4 leading-tight opacity-85">{percent !== null && !old ? t(percent >= 50 ? "Likely a bluff (estimate)" : "Maybe real (estimate)") : tactic && TACTIC_TEXT[tactic] ? t(TACTIC_TEXT[tactic]) : old ? "" : t("Wakes up at “final price”")}</p>
        </div>}
      </section>

      <section className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-3" aria-label="Conversation" aria-live="polite">
        {back && <p className="rounded-lg bg-saffron/40 px-4 py-2 text-sm"><b>{t("Replay")}</b> {t("Same shopkeeper, same secret lowest price. This score is not saved.")}</p>}
        {focus && !back && <p className="rounded-lg bg-saffron/40 px-4 py-2 text-sm"><b>{t("Practise this:")}</b> {t(focus)}</p>}
        {lines.map((l, i) => (
          <Bubble key={i} who={l.who} name={view.shopkeeperName}>
            {l.text}
            {l.final && <span className="mt-1 block text-xs font-semibold text-clay">{t("Said “final”. Real or bluff?")}</span>}
          </Bubble>
        ))}
        {firstTurn && <Starters asking={view.askingPrice} target={view.targetPrice} quantity={view.quantity ?? undefined} onPick={(text) => void send({ text })} />}
        {error && (
          <p role="alert" className="rounded-lg bg-clay/10 px-4 py-2 text-sm text-clay">
            {t(errorText(error))} {OUTAGE.has(error) && <button onClick={onDemo} className="font-semibold underline">{t("Play the recorded demo")}</button>}
          </p>
        )}
        <div ref={end} />
      </section>

      <footer className="border-t border-ink/10 bg-paper px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {over ? (
          <div className="py-2 text-center">
            <p className="font-display text-2xl font-medium">
              {view.finalPrice !== null ? t("Deal at {price}", { price: formatRupees(view.finalPrice) }) : view.status === "buyer_left" ? t("You walked away") : t("{name} ended the talk", { name: view.shopkeeperName })}
            </p>
            <button onClick={() => onClosed(token.current, moments.current, { log, ...count.current })} className="btn mt-2 w-full py-3 text-lg">{t("See my scorecard")}</button>
          </div>
        ) : (
          <>
            {showHint && read && (
              <div className="mb-2 rounded-2xl border border-ink/15 bg-white px-4 py-2 text-sm">
                <p className="text-ink/80">{t(read.hint.why)}</p>
                <p className="mt-0.5 text-base font-semibold">&ldquo;{read.hint.line}&rdquo;</p>
              </div>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <button onClick={() => setShowHint((s) => !s)} disabled={!read} aria-expanded={showHint} className="justify-self-start rounded-lg px-1 py-2 leading-tight max-w-full text-xs wrap-anywhere min-[360px]:text-sm font-semibold underline">{showHint ? t("Hide hint") : t("Give me a hint")}</button>
              <button onClick={mic} disabled={phase === "thinking"} aria-label={t(PHASE_TEXT[phase])} className={`mic ${phase === "listening" ? "mic-live" : ""}`}>
                <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  {phase === "listening" ? <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" /> : (<><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>)}
                </svg>
              </button>
              <button onClick={onQuit} className="justify-self-end rounded-lg px-1 py-2 text-right leading-tight max-w-full text-xs wrap-anywhere min-[360px]:text-sm font-semibold underline">{t("Leave shop")}</button>
            </div>
            <p className="mt-1.5 text-center text-sm font-semibold" role="status">{t(PHASE_TEXT[phase])}</p>
            <form onSubmit={submit} className="mt-1.5 flex gap-2">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} aria-label={t("Or type your line")} placeholder={t("Or type your line")} className="field mt-0 min-w-0 flex-1" />
              <button disabled={!draft.trim() || phase === "thinking"} aria-label={t("Say")} className="btn px-4"><SendIcon /></button>
            </form>
          </>
        )}
        <Latency log={log} prism={read?.ms ?? null} />
      </footer>
    </Frame>
  );
}

/** Three true lines for a buyer who does not know how to start. */
function Starters({ asking, target, quantity, onPick }: { asking: number; target: number; quantity?: number; onPick: (text: string) => void }) {
  const { t, lang } = useLang();
  const offer = { price: formatRupees(firstOffer(asking, target, quantity)) };
  const lines = lang === "hinglish" ? HINGLISH_STARTERS.map((s) => fill(s, offer)) : STARTERS.map((s) => t(s, offer));
  return (
    <div className="flex flex-col items-end gap-2 pt-1">
      <p className="text-xs font-semibold text-ink/75">{t("Not sure how to start? Tap a line.")}</p>
      {lines.map((s) => <button key={s} onClick={() => onPick(s)} className="max-w-[85%] rounded-2xl border border-navy/40 bg-white px-4 py-2 text-right font-semibold text-navy">{s}</button>)}
    </div>
  );
}
