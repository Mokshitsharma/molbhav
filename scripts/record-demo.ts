/**
 * Records one real run for the "recorded demo". Buyer lines are scripted and
 * spoken by Bulbul; everything the shopkeeper does comes from the live app.
 * The deal (0.98) was picked because it has a bluff and an honest "final" in it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { finalFacts } from "@/lib/engine/bluff";
import { createDeal, decide, publicView } from "@/lib/engine/engine";
import { toMove } from "@/lib/engine/interpret";
import { checkReply, openingLine, templateReply } from "@/lib/engine/reply";
import { recordTurn, scoreDeal } from "@/lib/engine/score";
import type { ShopkeeperId } from "@/lib/engine/types";
import { phrase, readIntent } from "@/lib/sarvam/chat";
import { readSeller, visibleState } from "@/lib/sarvam/prism";
import { transcribe } from "@/lib/sarvam/stt";
import { speak } from "@/lib/sarvam/tts";
import type { Session } from "@/lib/server/session";

const LINES = ["दीदी, ये तो बहुत महँगा है, थोड़ा कम कीजिए।", "तैंतीस सौ में दे दीजिए ना।", "अभी cash दे दूँगा, चौंतीस सौ।", "पैंतीस सौ में दे दीजिए, बात पक्की।", "ठीक है, दे दीजिए।"];

async function say(text: string, keeper: ShopkeeperId, file: string) {
  const parts: Uint8Array[] = [];
  for await (const c of (await speak({ text, keeper, lang: "hinglish" })) as unknown as AsyncIterable<Uint8Array>) parts.push(c);
  const mp3 = Buffer.concat(parts);
  writeFileSync(`public/demo/${file}`, mp3);
  return mp3;
}

async function main() {
  mkdirSync("public/demo", { recursive: true });
  let deal = createDeal({ shopkeeperId: "friendly", item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, random: Number(process.argv[2] ?? 0.98) });
  const open = openingLine("friendly", 4500, "hinglish");
  await say(open, "friendly", "0.mp3");
  const session: Session = { deal, lang: "hinglish", recent: [{ who: "shopkeeper", text: open }], turns: [] };
  const steps: object[] = [{ who: "shopkeeper", text: open, audio: "0.mp3", price: 4500, patience: publicView(deal).patience, bluff: null, final: false }];

  for (const [i, line] of LINES.entries()) {
    if (deal.status !== "open") break;
    const mp3 = await say(line, "stubborn", `${i + 1}b.mp3`);
    const { text: heard } = await transcribe(new Blob([new Uint8Array(mp3)], { type: "audio/mpeg" }), "hinglish", deal.item);
    const move = toMove(heard, await readIntent(heard, session), deal);
    const { state, decision } = decide(deal, move);
    session.recent.push({ who: "buyer", text: heard });
    const said = await phrase(decision, session, "friendly");
    const ok = checkReply(said, decision, "friendly", [], { lang: "hinglish" });
    const text = ok.ok ? said : templateReply(decision, "hinglish", "friendly");
    session.turns.push(recordTurn(deal, state, move, decision, heard));
    session.recent = [...session.recent, { who: "shopkeeper" as const, text }].slice(-6);
    session.deal = deal = state;
    await say(text, "friendly", `${i + 1}s.mp3`);
    const bluff = deal.status === "open" ? (await readSeller(visibleState(session), finalFacts(session.deal))).bluff : null;
    const v = publicView(deal);
    steps.push({ who: "buyer", text: heard, audio: `${i + 1}b.mp3` });
    steps.push({ who: "shopkeeper", text, audio: `${i + 1}s.mp3`, price: v.currentPrice, patience: v.patience, bluff, final: decision.isFinal });
    console.log(heard, "|", decision.action, decision.price, decision.isFinal ? "FINAL" : "", "|", text, "|", ok.ok ? "model" : ok.why, bluff);
  }
  if (deal.status === "open") throw new Error("Demo deal did not close; change the script");
  writeFileSync("src/components/demo.json", JSON.stringify({ recordedAt: new Date().toISOString(), item: deal.item, maxPatience: 9, steps, card: scoreDeal(deal, session.turns) }, null, 1));
  console.log("closed:", deal.status, deal.finalPrice, JSON.stringify(deal.claims));
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
