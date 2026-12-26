"use client";

import { useEffect, useRef, useState } from "react";
import { codeOf, errorText, post, warmUp } from "@/lib/client/api";
import { EarlyReply } from "@/lib/client/early";
import { soundsFinished } from "@/lib/client/endpoint";
import { logReal } from "@/lib/client/history";
import type { Player } from "@/lib/client/player";
import { startRecording, type Recording } from "@/lib/client/recorder";
import { languageCode, LANGUAGE_NAMES, LANGUAGES, needTranslator, type Language } from "@/lib/engine/languages";
import { consentLine, type CopilotMove } from "@/lib/engine/copilot";
import { formatRupees } from "@/lib/engine/numbers";
import type { FromBill } from "./BillFlow";
import { GoalBar } from "./GoalBar";
import { LanguagePicker } from "./LanguagePicker";
import { MarketCheck } from "./MarketCheck";
import { QuickFill } from "./QuickFill";
import { useLang } from "./lang";
import { Frame, SendIcon } from "./ui";

interface Advice { state: "ok"; token: string; /** Null when the line could not be put into the shopkeeper's language. */ speech: string | null; say: { text: string; lang: Language } | null; meaning?: string | null; move: CopilotMove; current: number; lastOffer: number | null; heard?: string; tactic: string | null }
type Reply = Advice | { state: "silence" } | { state: "confirm"; heard: string; meaning: string | null; token: string };
type Phase = "idle" | "listening" | "thinking";
const HEAD: Record<CopilotMove["action"], string> = { offer: "Say this", accept: "You can agree at this price", hold: "Ask again", walk: "Time to walk away" };
/** How to answer each kind of pressure Prism can name. */
const ANSWER: Record<string, string> = {
  final_price: "Sounds like “final price” talk. Make one more polite offer, or stay quiet for a moment.",
  hurry: "Sounds like hurry. You can take your time.",
  loss: "Sounds like “I'm losing money”. Stay polite and repeat your price.",
  rapport: "Sounds like friendly pressure. Be warm back and keep your price.",
  quality: "Sounds like praise for the product. Agree, then return to the price.",
};
const num = (s: string) => Number(s.replace(/\D/g, "").slice(0, 8));

export function Copilot({ from, player, onBack, onSavings }: { from: FromBill | null; player: Player; onBack: () => void; onSavings: () => void }) {
  const { lang, t: tr } = useLang();
  const [item, setItem] = useState(from?.item ?? "");
  const [quoted, setQuoted] = useState(from ? String(from.askingPrice) : "");
  const [target, setTarget] = useState(from ? String(from.targetPrice) : "");
  const [max, setMax] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [confirm, setConfirm] = useState<{ text: string; meaning: string | null; theirs: boolean } | null>(null);
  const [other, setOther] = useState<Language | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState(true);
  const [typed, setTyped] = useState("");
  const [price, setPrice] = useState("");
  const [paid, setPaid] = useState("");
  const [closing, setClosing] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const token = useRef("");
  const recording = useRef<Recording | null>(null);
  const early = useRef<EarlyReply<Reply> | null>(null);
  const alive = useRef(true);
  const opening = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; recording.current?.cancel(); early.current?.resume(); player.stop(); };
  }, [player]);

  const theirs = other && needTranslator(lang, other) ? other : null;
  const play = (ticket: string) => void player.play(ticket, { start: () => {}, end: (ok) => { if (!ok && alive.current) setError("no_voice"); } });
  async function askConsent() {
    player.unlock();
    setError(null);
    try {
      const r = await post<{ speech: string }>("/api/copilot", () => { const f = new FormData(); f.set("consent", theirs ?? lang); return f; });
      if (alive.current) play(r.speech);
    } catch (e) { if (alive.current) setError(codeOf(e)); }
  }

  const q = num(quoted), t = num(target), m = num(max);
  const problem = !item.trim() || !q || !t || !m ? "Fill in all four boxes." : q < 10 ? "The quoted price must be at least ₹10." : t >= q ? "Your target must be below the quoted price." : m < t || m > q ? "Your maximum must be between your target and the quoted price." : null;

  const ask = (fill: (f: FormData) => void, signal?: AbortSignal) => post<Reply>("/api/copilot", () => { const f = new FormData(); fill(f); return f; }, signal);
  /** The line for the shopkeeper's ears is almost always played, so load its voice at once. */
  const load = (r: Reply) => { if (r.state === "ok" && r.say && r.speech) player.prepare(r.speech); };

  async function send(fill: (f: FormData) => void, fromClip = false) {
    setPhase("thinking");
    setError(null);
    try {
      const started = fromClip ? await early.current?.take() : null;
      const r = started && started.state !== "silence" ? started : await ask(fill);
      if (!alive.current) return;
      if (r.state === "silence") setError("silence");
      else if (r.state === "confirm") { token.current = r.token; setConfirm({ text: r.heard, meaning: r.meaning, theirs: fromClip }); setPrice(""); }
      else { token.current = r.token; if (r !== started) load(r); setAdvice(r); setConfirm(null); setSaid(true); setTyped(""); }
    } catch (e) {
      if (alive.current) setError(codeOf(e));
    } finally {
      if (alive.current) setPhase("idle");
    }
  }
  const next = (f: FormData) => { f.set("token", token.current); if (said) f.set("used", "yes"); };

  async function finish() {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    const { audio, spoke } = await rec.stop();
    if (!alive.current) return;
    if (spoke) return void send((f) => { next(f); f.set("audio", audio, "seller"); }, true);
    early.current?.resume();
    setPhase("idle");
    setError("silence");
  }
  async function listen() {
    if (phase === "listening") return finish();
    if (phase === "thinking" || opening.current) return;
    opening.current = true;
    player.stop();
    setError(null);
    warmUp();
    try {
      early.current = new EarlyReply<Reply>(
        (audio, signal) => ask((f) => { next(f); f.set("audio", audio, "seller"); }, signal),
        load,
        (r) => r.state === "ok" && soundsFinished({ heard: true, transcript: r.heard ?? "", action: "", debug: { intent: "offer" } }),
      );
      const rec = await startRecording(() => void finish(), early.current);
      if (!alive.current || !opening.current) return rec.cancel();
      recording.current = rec;
      setPhase("listening");
    } catch (e) {
      if (opening.current) setError(typeof e === "string" ? e : "unsupported");
    } finally { opening.current = false; }
  }
  function submitTyped(e: React.FormEvent) {
    e.preventDefault();
    if (!typed.trim() || phase === "thinking") return;
    // Typing takes over from the mic, even while the browser is still asking for permission.
    opening.current = false;
    recording.current?.cancel();
    recording.current = null;
    early.current?.resume();
    void send((f) => { next(f); f.set("text", typed.trim()); });
  }

  if (saved !== null) {
    return (
      <Frame scroll>
        <div className="flex flex-1 flex-col justify-center gap-4 px-5 text-center">
          <p className="text-5xl font-medium tracking-tight">{formatRupees(saved)}</p>
          <p>{tr("less than the quoted price. Saved on this phone as your own report.")}</p>
          <GoalBar />
          <button onClick={onSavings} className="btn py-3 text-lg">{tr("See my savings goal")}</button>
          <button onClick={onBack} className="font-semibold underline">{tr("Done")}</button>
        </div>
      </Frame>
    );
  }
  if (!advice) {
    return (
      <Frame scroll>
        <form className="flex flex-1 flex-col gap-4 px-5 pt-5 pb-8" onSubmit={(e) => { e.preventDefault(); if (!problem && agreed) { player.unlock(); void send((f) => f.set("setup", JSON.stringify({ item: item.trim(), quoted: q, target: t, max: m, lang, ...(theirs && { theirs }) }))); } }}>
          <h1 className="font-display text-3xl leading-tight font-medium">{tr("Help me at the shop")}</h1>
          <p className="text-ink/80">{tr("After the shopkeeper speaks, you get one line to say back. It never goes above your maximum.")}</p>
          <LanguagePicker />
          <label className="text-sm font-semibold">{tr("The shopkeeper's language")}
            <select className="field" value={theirs ?? ""} onChange={(e) => setOther((e.target.value || null) as Language | null)}>
              <option value="">{tr("The same language as me")}</option>
              {LANGUAGES.filter((l) => l !== "hinglish" && needTranslator(lang, l)).map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l].label} ({LANGUAGE_NAMES[l].name})</option>)}
            </select>
          </label>
          {theirs && <p className="-mt-2 text-sm text-ink/80">{tr("You read everything in your language. The phone says your line aloud in theirs.")}</p>}
          <QuickFill lang={lang} onFill={(f) => { if (f.item) setItem(f.item); if (f.quoted) setQuoted(String(f.quoted)); if (f.target) setTarget(String(f.target)); }} />
          <div className="grid grid-cols-3 items-end gap-3 text-sm leading-tight font-semibold">
            <label className="col-span-3">{tr("Item")}<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
            <label>{tr("Quoted (₹)")}<input className="field" inputMode="numeric" value={quoted} onChange={(e) => setQuoted(e.target.value.replace(/\D/g, ""))} /></label>
            <label>{tr("Target (₹)")}<input className="field" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} /></label>
            <label>{tr("Maximum (₹)")}<input className="field" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} /></label>
          </div>
          <MarketCheck item={item} quoted={q} target={t} onPick={(p) => setTarget(String(p))} />
          <div className="rounded-2xl border border-ink/15 bg-white px-4 py-3">
            <p className="font-display text-xl font-medium">{tr("Ask the shopkeeper before listening")}</p>
            <p className="mt-1 text-sm">{tr("Say")}: &ldquo;<span lang={languageCode(theirs ?? lang)}>{consentLine(theirs ?? lang)}</span>&rdquo;{theirs && lang !== theirs && <> ({consentLine(lang)})</>} {tr("The phone listens only when you tap. The clip goes to Sarvam AI to be written down. This app does not store it.")}</p>
            {theirs && <button type="button" onClick={() => void askConsent()} className="btn-2 mt-2 px-4 py-2">{tr("Play this to the shopkeeper (AI voice)")}</button>}
            <label className="mt-2 flex items-start gap-3 font-semibold"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-5 accent-navy" />{tr("I will ask first, and use typing if they say no.")}</label>
          </div>
          <button disabled={Boolean(problem) || !agreed || phase !== "idle"} className="btn py-4 text-xl">{phase === "thinking" ? tr("Getting your first line…") : tr("Start")}</button>
          {problem && (item || quoted) && <p className="text-sm text-ink/80">{tr(problem)}</p>}
          {error && <p role="alert" className="text-clay">{tr(errorText(error))}</p>}
          <button type="button" onClick={onBack} className="self-start font-semibold underline">{tr("Back")}</button>
        </form>
      </Frame>
    );
  }

  const mv = advice.move;
  return (
    <Frame>
      {phase === "listening" && <p role="status" className="animate-pulse bg-clay py-2 text-center font-bold text-white">● {tr("Listening to the shopkeeper")}</p>}
      <section className="counter flex justify-between px-5 py-2.5 text-sm font-semibold"><span>{tr("Their price")} {formatRupees(advice.current)}</span>{/* The phone faces the shopkeeper when it speaks for you, so your limits stay hidden. */}{!theirs && <><span>{tr("target")} {formatRupees(t)}</span><span>{tr("maximum")} {formatRupees(m)}</span></>}</section>
      <section className="flex min-h-0 flex-1 flex-col justify-center-safe gap-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {closing ? (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const n = num(paid); if (n > 0 && n <= q) { logReal({ item: item.trim(), quoted: q, paid: n }); setSaved(q - n); } }}>
            <label className="font-display text-2xl font-medium">{tr("What did you pay? (₹)")}<input autoFocus className="field text-xl" inputMode="numeric" value={paid} onChange={(e) => setPaid(e.target.value.replace(/\D/g, ""))} /></label>
            <button disabled={!num(paid) || num(paid) > q} className="btn w-full py-3 text-lg">{tr("Save")}</button>
            <button type="button" onClick={() => setClosing(false)} className="font-semibold underline">{tr("Keep bargaining")}</button>
          </form>
        ) : confirm !== null ? (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const n = num(price); if (n) void send((f) => { next(f); f.set("text", confirm.text); if (confirm.theirs) f.set("theirs", "yes"); f.set("price", String(n)); }, confirm.theirs); }}>
            <p className="text-ink/80">{tr("The app heard")}: &ldquo;{confirm.text}&rdquo;</p>
            {confirm.meaning && <p className="font-semibold">{tr("It means")}: &ldquo;{confirm.meaning}&rdquo;</p>}
            <label className="font-display text-2xl font-medium">{tr("What is their price now? (₹)")}<input autoFocus className="field text-xl" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} /></label>
            <button disabled={!num(price) || phase !== "idle"} className="btn w-full py-3 text-lg">{tr("Use this price")}</button>
            <button type="button" onClick={() => send((f) => { next(f); f.set("text", confirm.text); if (confirm.theirs) f.set("theirs", "yes"); f.set("price", String(advice.current)); }, confirm.theirs)} className="font-semibold underline">{tr("Their price did not change")}</button>
          </form>
        ) : (
          <>
            {advice.heard && <p className="text-ink/75">{tr("They said")}: &ldquo;{advice.heard}&rdquo;</p>}
            {advice.meaning && <p className="text-lg leading-snug font-semibold">{tr("It means")}: &ldquo;{advice.meaning}&rdquo;</p>}
            <p className="font-display text-xl font-medium text-navy">{tr(HEAD[mv.action])}</p>
            {advice.say ? (
              <div className="rounded-2xl counter px-4 py-3 text-white">
                <p lang={languageCode(advice.say.lang)} className="text-xl leading-snug font-bold">{advice.say.text}</p>
                <p className="mt-1">{tr("It means")}: &ldquo;{mv.line}&rdquo;</p>
                <button onClick={() => { setSaid(true); play(advice.speech!); }} className="btn mt-3 w-full py-3 text-lg">{tr("Play this to the shopkeeper (AI voice)")}</button>
              </div>
            ) : <p className="text-[2rem] leading-snug font-bold text-balance">{mv.line}</p>}
            {!advice.speech && <p role="alert" className="text-sm text-clay">{tr("We could not translate this line. Write down only the price and show it.")}</p>}
            <p className="text-ink/80">{tr(mv.why)}</p>
            {advice.tactic && ANSWER[advice.tactic] && <p className="rounded-lg bg-saffron/30 px-3 py-2 text-sm">{tr(ANSWER[advice.tactic])}</p>}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {!advice.say && advice.speech && <button onClick={() => play(advice.speech!)} className="font-semibold underline">{tr("Play in earphones (AI voice)")}</button>}
              {mv.action === "offer" && <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={said} onChange={(e) => { early.current?.resume(); setSaid(e.target.checked); }} className="size-5 accent-navy" />{tr("I said this offer")}</label>}
            </div>
          </>
        )}
        {error && <p role="alert" className="rounded-lg bg-clay/10 px-4 py-2 text-sm text-clay">{tr(errorText(error))}</p>}
      </section>
      {!closing && confirm === null && (
        <footer className="border-t border-ink/10 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button onClick={listen} disabled={phase === "thinking"} className={`btn w-full py-4 text-xl ${phase === "listening" ? "!bg-navy" : ""}`}>{phase === "listening" ? tr("Stop listening") : phase === "thinking" ? tr("Thinking…") : tr("Hear the shopkeeper")}</button>
          <form className="mt-2.5 flex gap-2" onSubmit={submitTyped}>
            <input className="field mt-0 min-w-0 flex-1" value={typed} maxLength={300} aria-label={tr("Or type what they said")} placeholder={tr("Or type what they said")} onChange={(e) => setTyped(e.target.value)} /><button disabled={!typed.trim() || phase === "thinking"} aria-label={tr("Send")} className="btn px-4"><SendIcon /></button>
          </form>
          <div className="mt-2 flex justify-between text-sm font-semibold"><button onClick={() => { player.stop(); setPaid(String(Math.min(advice.current, q))); setClosing(true); }} className="py-2 underline">{tr("I bought it")}</button><button onClick={onBack} className="py-2 underline">{tr("I walked away")}</button></div>
        </footer>
      )}
    </Frame>
  );
}
