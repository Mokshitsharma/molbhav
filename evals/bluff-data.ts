/**
 * Builds the simulated bluff set: every line where a shopkeeper says "final",
 * worded by the live model, with the engine's truth. Split by deal: 100
 * development, the rest held out. Run once; the file is then fixed.
 */
import { writeFileSync } from "node:fs";
import { nextOffer } from "@/lib/engine/coach";
import { createDeal, decide } from "@/lib/engine/engine";
import { formatRupees } from "@/lib/engine/numbers";
import { checkReply, openingLine, templateReply } from "@/lib/engine/reply";
import { recordTurn } from "@/lib/engine/score";
import { phrase } from "@/lib/sarvam/chat";
import { visibleState } from "@/lib/sarvam/prism";
import type { Session } from "@/lib/server/session";

const ITEMS: [string, number][] = [["Mixer grinder", 4500], ["Silk saree", 12000], ["Study table", 8000], ["Bluetooth speaker", 2200], ["Jeans", 1800], ["Ceiling fan", 3200], ["Office chair", 6500], ["Carpet", 15000]];
const KEEPERS = ["friendly", "stubborn", "fast"] as const;
const TACTICS = ["none", "cash", "none", "bundle", "none", "loyalty"] as const;
const DEALS = 96;
const DEV_DEALS = 48;

async function main() {
  const jobs: { split: "dev" | "test"; run: () => Promise<object> }[] = [];
  for (let i = 0; i < DEALS; i++) {
    const [item, asking] = ITEMS[i % ITEMS.length];
    const share = [0.85, 0.8, 0.75, 0.7][Math.floor(i / 3) % 4];
    let deal = createDeal({ shopkeeperId: KEEPERS[i % 3], item, askingPrice: asking, targetPrice: Math.round(asking * share), random: ((i * 37) % 97) / 97 });
    const s: Session = { deal, lang: "hinglish", recent: [{ who: "shopkeeper", text: openingLine(deal.shopkeeperId, asking, "hinglish") }], turns: [] };
    while (deal.status === "open") {
      const offer = nextOffer(deal);
      const tactic = TACTICS[(i + deal.round) % TACTICS.length];
      const text = { none: `${formatRupees(offer)} में दे दीजिए।`, cash: `अभी payment कर देंगे, ${formatRupees(offer)}।`, bundle: `साथ में कुछ free दीजिए, ${formatRupees(offer)}।`, loyalty: `हमेशा यहीं से लेते हैं, ${formatRupees(offer)}।` }[tactic];
      const move = { intent: "offer" as const, tactic, offer };
      const { state, decision } = decide(deal, move);
      s.turns.push(recordTurn(deal, state, move, decision, text));
      s.recent = [...s.recent, { who: "buyer" as const, text }].slice(-5);
      deal = s.deal = state;
      const claim = decision.isFinal ? state.claims.at(-1)! : null;
      const fallback = templateReply(decision, "hinglish", state.shopkeeperId);
      if (claim) {
        const frozen: Session = structuredClone(s);
        jobs.push({
          split: i < DEV_DEALS ? "dev" : "test",
          run: async () => {
            let text = fallback;
            let by = "template";
            const said = await phrase(decision, frozen, state.shopkeeperId).catch(() => "");
            if (checkReply(said, decision, state.shopkeeperId, [], { lang: "hinglish" }).ok) { text = said; by = "model"; }
            frozen.recent.push({ who: "shopkeeper", text });
            return { deal: i, keeper: state.shopkeeperId, tell: claim.tell, bluff: claim.bluff, by, state: visibleState(frozen) };
          },
        });
      }
      s.recent.push({ who: "shopkeeper", text: fallback });
    }
  }
  const out: Record<string, object[]> = { dev: [], test: [] };
  const count = { dev: jobs.filter((j) => j.split === "dev").length, test: jobs.filter((j) => j.split === "test").length };
  console.log("claims", count);
  await Promise.all(jobs.map(async (j, k) => {
    await new Promise((r) => setTimeout(r, k * 1100));
    out[j.split].push(await j.run());
  }));
  writeFileSync("evals/bluff-sim.json", JSON.stringify(out, null, 1));
  for (const k of ["dev", "test"]) {
    const xs = out[k] as { bluff: boolean; by: string }[];
    console.log(k, xs.length, "bluffs", xs.filter((x) => x.bluff).length, "worded by model", xs.filter((x) => x.by === "model").length);
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
