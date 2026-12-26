import { decide } from "@/lib/engine/engine";
import { heuristicIntent, understand, type RawIntent } from "@/lib/engine/interpret";
import { recordTurn } from "@/lib/engine/score";
import { inScript } from "@/lib/engine/languages";
import { checkReply, openingWord, templateReply } from "@/lib/engine/reply";
import type { Decision } from "@/lib/engine/types";
import { phrase, readIntent } from "@/lib/sarvam/chat";
import { sarvamFailure } from "./http";
import type { Session } from "./session";

export type Step = "intent" | "engine" | "phrase";
export type Timed = <T>(step: Step, run: () => T | Promise<T>) => Promise<T>;

/** One buyer line in, one shopkeeper line out. Shared by the shop screen and the phone-style call. */
export async function takeTurn(session: Session, transcript: string, english: string | null, timed: Timed) {
  const rules = () => heuristicIntent(english ?? transcript);

  // 1. What did they mean? Keyword rules guess at once, so the reply can be
  // worded while the model reads the line. Rules also take over if it fails.
  const recent = [...session.recent, { who: "buyer" as const, text: transcript }].slice(-5);
  const word = (d: Decision) => phrase(d, { ...session, recent }, session.deal.shopkeeperId);
  const guess = decide(session.deal, understand(transcript, english, rules(), session.deal)).decision;
  const early = word(guess);
  early.catch(() => {});
  let raw: RawIntent;
  let intentBy: "model" | "rules" = "model";
  try {
    raw = await timed("intent", () => readIntent(transcript, session));
  } catch (e) {
    sarvamFailure("intent", e);
    raw = rules();
    intentBy = "rules";
  }

  // 2. The engine alone sets the price.
  const move = understand(transcript, english, raw, session.deal);
  const { state, decision } = await timed("engine", () => decide(session.deal, move));

  // 3. The model phrases it; the check rejects any other price.
  const guessed = JSON.stringify(guess) === JSON.stringify(decision);
  const lastLines = session.recent.filter((r) => r.who === "shopkeeper").map((r) => r.text).slice(-3);
  // The words in this line decide what she reacts to. The model may still be thinking of an earlier point.
  let reply = templateReply(decision, session.lang, state.shopkeeperId, { lastLines, turn: state.seed + state.round, tactic: rules().tactic });
  let replyBy: "model" | "template" = "template";
  let rejected: string | null = null;
  try {
    const said = await timed("phrase", () => (guessed ? early : word(decision)));
    // The nine regional languages have one template a situation. If that would repeat her too, the model's line is better.
    const canVary = !lastLines.some((l) => openingWord(l) === openingWord(reply));
    const check = checkReply(said, decision, state.shopkeeperId, canVary ? lastLines : [], { lang: session.lang, now: transcript, before: session.turns.map((t) => t.text) });
    if (check.ok && !inScript(said, session.lang)) rejected = "wrong_language";
    else if (check.ok) {
      reply = said;
      replyBy = "model";
    } else rejected = check.why;
  } catch (e) {
    sarvamFailure("phrase", e);
    rejected = "model_error";
  }

  const next: Session = { ...session, deal: state, turns: [...session.turns, recordTurn(session.deal, state, move, decision, transcript)], recent: [...recent, { who: "shopkeeper" as const, text: reply }].slice(-6) };
  return { next, decision, reply, debug: { intent: raw.intent, tactic: raw.tactic, intentBy, replyBy, rejected, guessed } };
}
