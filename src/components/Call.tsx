"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import { dealFace } from "@/lib/client/face";
import { errorText, post, type SessionReply } from "@/lib/client/api";
import { formatRupees } from "@/lib/engine/numbers";
import { Keeper } from "./Keeper";
import { useLang } from "./lang";
import { Bubble, Frame } from "./ui";

type Phase = "before" | "connecting" | "listening" | "speaking" | "ended";
interface Line { who: "buyer" | "shopkeeper"; text: string }
type State = Pick<SessionReply, "token" | "view">;

const CALL_TEXT: Record<Phase, string> = {
  before: "Ready to call", connecting: "Calling…", listening: "Your turn. Just talk.", speaking: "Gupta ji is talking. You can cut in.", ended: "Call ended",
};
const sdk = () => import("@sarvam/voice-agents-sdk/browser");
/** Ask first: the SDK does not report a blocked microphone, and a call costs credits. */
async function needMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw "unsupported";
  const mic = await navigator.mediaDevices.getUserMedia({ audio: true }).catch((e: DOMException) => { throw e.name === "NotFoundError" ? "no_mic" : "denied"; });
  mic.getTracks().forEach((track) => track.stop());
}
/** The SDK puts our server's answer inside its error message. */
function whyNot(e: unknown): string {
  if (typeof e === "string") return e;
  const message = e instanceof Error ? e.message : "";
  return /"error":\s*"(\w+)"/.exec(message)?.[1] ?? "network";
}

/** A hands-free call with Sarvam's Voice Agents. Our engine still decides every price. */
export function Call({ first, onClosed, onQuit }: { first: SessionReply; onClosed: (token: string) => void; onQuit: () => void }) {
  const { lang, t } = useLang();
  const [phase, setPhase] = useState<Phase>("before");
  const [state, setState] = useState<State>(first);
  const [lines, setLines] = useState<Line[]>([{ who: "shopkeeper", text: first.reply }]);
  const [error, setError] = useState<string | null>(null);
  const agent = useRef<ConversationAgent | null>(null);
  const alive = useRef(true);
  const over = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const hangUp = useCallback(async () => {
    const a = agent.current;
    agent.current = null;
    await a?.stop().catch(() => {});
    if (alive.current) setPhase((p) => (p === "before" ? p : "ended"));
  }, []);

  useEffect(() => {
    alive.current = true;
    void sdk().catch(() => {});
    return () => { alive.current = false; void hangUp(); };
  }, [hangUp]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines, error]);

  const refresh = useCallback(async () => {
    const now = await post<State>("/api/call/state", () => JSON.stringify({ token: first.token })).catch(() => null);
    if (!now || !alive.current) return;
    setState(now);
    if (now.view.status !== "open" && !over.current) {
      over.current = true;
      // The goodbye is still being spoken. Hang up when it ends, or after 15 s.
      setTimeout(() => void hangUp(), 15_000);
    }
  }, [first.token, hangUp]);

  async function call() {
    setPhase("connecting");
    setError(null);
    try {
      await needMic();
      const { ConversationAgent, BrowserAudioInterface, InteractionType } = await sdk();
      const a = new ConversationAgent({
        apiKey: first.token, // Our server checks this sealed deal, then adds the real key.
        baseUrl: `${location.origin}/api/call/link/`,
        platform: "browser",
        audioInterface: new BrowserAudioInterface(),
        config: {
          org_id: "molbhav", workspace_id: "molbhav", app_id: "practice", user_identifier_type: "custom", user_identifier: "practice",
          interaction_type: InteractionType.CALL, input_sample_rate: 16000, output_sample_rate: 22050,
          agent_variables: { deal_token: first.token, item: first.view.item, asking_price: String(first.view.askingPrice) },
          initial_bot_message: first.reply, // The SDK exports this name as a type only.
          initial_language_name: (lang === "en" ? "English" : "Hindi") as never,
        },
        transcriptCallback: async (m) => {
          const text = m.content.trim();
          if (!text || !alive.current) return;
          const who = m.role === "bot" ? "shopkeeper" as const : "buyer" as const;
          setLines((l) => {
            const last = l.at(-1);
            if (last?.text === text) return l;
            // Sarvam resends the buyer's sentence as it grows.
            return who === "buyer" && last?.who === "buyer" ? [...l.slice(0, -1), { who, text }] : [...l, { who, text }];
          });
          if (who === "shopkeeper") void refresh();
        },
        stateCallback: (now, before) => {
          if (!alive.current || agent.current !== a) return;
          const s = String(now);
          if (s === "speaking") setPhase("speaking");
          else if (s === "listening") {
            setPhase("listening");
            if (over.current && String(before) === "speaking") void hangUp();
          }
        },
        endCallback: async () => { if (agent.current === a) { await refresh(); await hangUp(); } },
      });
      agent.current = a;
      await a.start();
      if (!(await a.waitForConnect(10))) throw new Error("timeout");
      if (!alive.current) return void a.stop().catch(() => {});
      setPhase((p) => (p === "connecting" ? "listening" : p));
    } catch (e) {
      await hangUp();
      if (!alive.current) return;
      setPhase("before");
      setError(whyNot(e));
    }
  }

  const { view } = state;
  const closed = view.status !== "open";
  const live = phase === "listening" || phase === "speaking" || phase === "connecting";
  return (
    <Frame>
      <section className="stage flex items-end justify-between gap-3 px-5 pt-3">
        <div className="relative h-28 shrink-0">
          <Keeper id={view.shopkeeperId} mood={phase === "speaking" ? "speaking" : phase === "listening" ? "listening" : "idle"} face={dealFace({ status: view.status })} />
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-ink/25 bg-white px-2 py-0.5 text-xs font-semibold whitespace-nowrap">{t("AI voice")}</span>
        </div>
        <div className="tag mb-3 px-5 py-2.5 text-right" aria-live="polite">
          <p className="max-w-40 truncate text-xs font-semibold">{view.item}</p>
          <p className="font-display text-4xl leading-none font-medium">{formatRupees(view.currentPrice)}</p>
          <p className="mt-1 text-xs">{view.currentPrice < view.askingPrice && <s className="mr-2 opacity-70">{formatRupees(view.askingPrice)}</s>}{t("target")} {formatRupees(view.targetPrice)}</p>
        </div>
      </section>
      <section className="counter px-5 py-2.5 text-sm font-semibold" role="status">{live && <span className="mr-2 inline-block size-2.5 animate-pulse rounded-full bg-clay-light" aria-hidden />}{t(CALL_TEXT[phase])}</section>

      <section className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-3" aria-label="Conversation" aria-live="polite">
        {phase === "before" ? (
          <div className="space-y-3">
            <h1 className="font-display text-2xl leading-tight font-medium">{t("Practise like a phone call")}</h1>
            <p>{t("No buttons to press. Talk to Gupta ji, cut in when you like, and hang up when you are done. A call lasts up to 3 minutes.")}</p>
            <p className="rounded-lg bg-saffron/40 px-4 py-2 text-sm">{t("This call runs on Sarvam Voice Agents. Sarvam keeps a record of the call, so do not share personal details.")}</p>
          </div>
        ) : lines.map((l, i) => <Bubble key={i} who={l.who} name={view.shopkeeperName}>{l.text}</Bubble>)}
        {error && <p role="alert" className="rounded-lg bg-clay/10 px-4 py-2 text-sm text-clay">{t(errorText(error))}</p>}
        <div ref={end} />
      </section>

      <footer className="border-t border-ink/10 bg-paper px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center">
        {closed && <p className="font-display text-2xl font-medium">{view.finalPrice !== null ? t("Deal at {price}", { price: formatRupees(view.finalPrice) }) : view.status === "buyer_left" ? t("You walked away") : t("{name} ended the talk", { name: view.shopkeeperName })}</p>}
        {/* No need to wait for the goodbye: leaving this screen hangs up. */}
        {closed ? <button onClick={() => onClosed(state.token)} className="btn mt-2 w-full py-3 text-lg">{t("See my scorecard")}</button>
          : phase === "before" ? <button onClick={call} className="btn w-full py-4 text-xl">{t("Start the call")}</button>
          : live ? <button onClick={() => void hangUp()} className="btn w-full py-4 text-xl">{t("Hang up")}</button> : null}
        {!live && !closed && <button onClick={onQuit} className="mt-2 py-2 font-semibold underline">{t("Leave shop")}</button>}
      </footer>
    </Frame>
  );
}
