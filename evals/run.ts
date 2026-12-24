/**
 * Runs 20 scripted negotiations (80 buyer lines) through the live models and
 * the engine. Paced to stay under the 60 requests a minute limit on Sarvam 105B.
 */
import { writeFileSync } from "node:fs";
import { createDeal, decide } from "@/lib/engine/engine";
import { heuristicIntent, toMove, type RawIntent } from "@/lib/engine/interpret";
import { parseAmounts } from "@/lib/engine/numbers";
import { checkReply, openingLine, templateReply } from "@/lib/engine/reply";
import { recordTurn } from "@/lib/engine/score";
import { phrase, readIntent } from "@/lib/sarvam/chat";
import type { Session } from "@/lib/server/session";
import { SCRIPTS } from "./negotiations";

const GAP_MS = 1100;
let nextSlot = 0;
async function slot() {
  const at = Math.max(Date.now(), nextSlot);
  nextSlot = at + GAP_MS;
  await new Promise((r) => setTimeout(r, at - Date.now()));
}
const pct = (a: number, b: number) => `${a}/${b} (${b ? Math.round((100 * a) / b) : 0}%)`;

async function main() {
  const rows: Record<string, unknown>[] = [];
  const misses: string[] = [];
  let intentOk = 0, offerOk = 0, tacticOk = 0, rulesOk = 0, lines = 0, apiErrors = 0;
  let floorBroken = 0, priceRose = 0, shownWrong = 0;
  const reply: Record<string, number> = {};
  const outcomes: Record<string, number> = {};

  await Promise.all([0, 1, 2, 3].map(async (w) => {
    for (const [i, sc] of SCRIPTS.entries()) {
      if (i % 4 !== w) continue;
      let deal = createDeal({ shopkeeperId: sc.keeper, item: sc.item, askingPrice: sc.asking, targetPrice: sc.target, random: ((i * 7919) % 1000) / 1000 });
      const session: Session = { deal, lang: "hinglish", recent: [{ who: "shopkeeper", text: openingLine(sc.keeper, sc.asking, "hinglish") }], turns: [] };
      for (const [text, intent, offer, tactic] of sc.lines) {
        lines++;
        let raw: RawIntent;
        try {
          await slot();
          raw = await readIntent(text, { ...session, deal });
        } catch {
          apiErrors++;
          raw = heuristicIntent(text);
        }
        const h = heuristicIntent(text);
        if (h.intent === intent && h.offer === offer) rulesOk++;
        if (raw.intent === intent) intentOk++;
        if (raw.offer === offer) offerOk++;
        if (raw.tactic === tactic) tacticOk++;
        if (raw.intent !== intent || raw.offer !== offer) misses.push(`${sc.id} "${text}": wanted ${intent} ${offer ?? "-"}, got ${raw.intent} ${raw.offer ?? "-"}`);

        // Intent is still scored after a deal closes; the engine is not run.
        if (deal.status !== "open") continue;
        const before = deal;
        const move = toMove(text, raw, deal);
        const { state, decision } = decide(deal, move);
        if (state.currentPrice > before.currentPrice) priceRose++;
        if (state.finalPrice !== null && state.finalPrice < before.floor) floorBroken++;
        session.recent = [...session.recent, { who: "buyer" as const, text }].slice(-5);
        let shown = templateReply(decision, "hinglish");
        let why = "accepted";
        let said = "";
        try {
          await slot();
          said = await phrase(decision, { ...session, deal }, sc.keeper);
          const c = checkReply(said, decision, sc.keeper);
          if (c.ok) shown = said;
          else why = c.why;
        } catch {
          apiErrors++;
          why = "api_error";
        }
        reply[why] = (reply[why] ?? 0) + 1;
        if (parseAmounts(shown, { strict: true }).some((a) => a.value !== decision.price)) shownWrong++;
        session.turns.push(recordTurn(before, state, move, decision, text));
        session.recent.push({ who: "shopkeeper", text: shown });
        deal = session.deal = state;
        rows.push({ id: sc.id, text, raw, action: decision.action, price: decision.price, isFinal: decision.isFinal, why, said, shown });
      }
      outcomes[deal.status] = (outcomes[deal.status] ?? 0) + 1;
    }
  }));

  const report = [
    `# Scripted negotiations`, ``, `Run: ${new Date().toISOString()}. ${SCRIPTS.length} negotiations, ${lines} buyer lines written and labelled by the project before the first run. Typed text, not speech.`, ``,
    `| Check | Result |`, `|---|---|`,
    `| Intent correct (Sarvam 105B) | ${pct(intentOk, lines)} |`, `| Offer amount correct (Sarvam 105B) | ${pct(offerOk, lines)} |`, `| Tactic correct (Sarvam 105B) | ${pct(tacticOk, lines)} |`,
    `| Intent and amount correct (keyword baseline) | ${pct(rulesOk, lines)} |`,
    `| Replies used as written | ${pct(reply.accepted ?? 0, rows.length)} |`, `| Replies replaced by a template | ${Object.entries(reply).filter(([k]) => k !== "accepted").map(([k, v]) => `${k} ${v}`).join(", ") || "none"} |`,
    `| Wrong price shown to the buyer | ${shownWrong} |`, `| Floor broken | ${floorBroken} |`, `| Price rose | ${priceRose} |`, `| API errors | ${apiErrors} |`,
    `| Outcomes | ${Object.entries(outcomes).map(([k, v]) => `${k} ${v}`).join(", ")} |`,
    ``, `## Misread lines`, ``, ...(misses.length ? misses.map((m) => `- ${m}`) : ["None."]), ``,
  ].join("\n");
  writeFileSync("evals/results/negotiations.md", report);
  writeFileSync("evals/results/negotiations.json", JSON.stringify({ rows }, null, 1));
  console.log(report);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
