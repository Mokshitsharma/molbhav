/**
 * Live check of every Sarvam call used in one voice turn. Uses a few paise of
 * credit. Bulbul speaks each line, then Saaras has to hear it correctly.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createDeal, decide } from "@/lib/engine/engine";
import { toMove } from "@/lib/engine/interpret";
import { parseAmounts } from "@/lib/engine/numbers";
import { checkReply } from "@/lib/engine/reply";
import { phrase, readIntent } from "@/lib/sarvam/chat";
import { hasKey } from "@/lib/sarvam/client";
import { transcribe } from "@/lib/sarvam/stt";
import { speak } from "@/lib/sarvam/tts";
import type { Session } from "@/lib/server/session";

const LINES = [
  { say: "भैया, ढाई सौ रुपये दूँगा", expect: 250 },
  { say: "साढ़े तीन हज़ार में दे दो ना", expect: 3500 },
  { say: "बगल वाली दुकान पर सस्ता है, आप पैंतीस सौ लगा दो", expect: 3500 },
];

async function timed<T>(run: () => Promise<T>): Promise<[T, number]> {
  const t = performance.now();
  const v = await run();
  return [v, Math.round(performance.now() - t)];
}

async function main() {
  if (!hasKey()) throw new Error("Add SARVAM_API_KEY to .env.local first");
  mkdirSync("scripts/out", { recursive: true });
  let failed = 0;

  for (const [i, line] of LINES.entries()) {
    const deal = createDeal({ shopkeeperId: "friendly", item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, random: 0.5 });
    const session: Session = { deal, lang: "hinglish", recent: [{ who: "shopkeeper", text: "आइए! यह ₹4,500 का है।" }], turns: [] };

    let first = 0;
    const [mp3, tts] = await timed(async () => {
      const t = performance.now();
      const parts: Uint8Array[] = [];
      for await (const c of (await speak({ text: line.say, keeper: "friendly", lang: "hinglish" })) as unknown as AsyncIterable<Uint8Array>) {
        first ||= Math.round(performance.now() - t);
        parts.push(c);
      }
      return Buffer.concat(parts);
    });
    writeFileSync(`scripts/out/line-${i + 1}.mp3`, mp3);

    const [{ text: heard }, stt] = await timed(() => transcribe(new Blob([new Uint8Array(mp3)], { type: "audio/mpeg" }), "hinglish", deal.item));
    const [raw, intent] = await timed(() => readIntent(heard, session));
    const { state, decision } = decide(deal, toMove(heard, raw, deal));
    session.recent.push({ who: "buyer", text: heard });
    const [reply, say] = await timed(() => phrase(decision, session, "friendly"));

    const ok = parseAmounts(heard).some((a) => a.value === line.expect);
    if (!ok) failed++;
    console.log(`\n${ok ? "PASS" : "FAIL"}  said: ${line.say}\n      heard: ${heard}`);
    console.log(`      intent: ${JSON.stringify(raw)}\n      engine: ${decision.action} ${decision.price} (now ${state.currentPrice})`);
    console.log(`      reply: ${reply}  ${JSON.stringify(checkReply(reply, decision))}`);
    console.log(`      ms: stt ${stt}, intent ${intent}, phrase ${say}, tts first byte ${first}, tts total ${tts}`);
  }
  console.log(`\n${LINES.length - failed}/${LINES.length} amounts heard correctly`);
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? `${e.name}: ${e.message}` : e);
  process.exitCode = 1;
});
