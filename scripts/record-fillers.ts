/** Records the short thinking sounds played while a reply is on its way. */
import { mkdirSync, writeFileSync } from "node:fs";
import { speak } from "@/lib/sarvam/tts";
import type { ShopkeeperId } from "@/lib/engine/types";

const SOUNDS: Record<ShopkeeperId, string[]> = {
  friendly: ["हम्म…", "अच्छा…", "अरे…"],
  stubborn: ["हम्म…", "देखिए…", "अच्छा…"],
  fast: ["हम्म…", "अरे…", "अच्छा…"],
};

async function main() {
  mkdirSync("public/voice", { recursive: true });
  await Promise.all(Object.entries(SOUNDS).flatMap(([keeper, lines]) => lines.map(async (text, i) => {
    const mp3 = await new Response(await speak({ text, keeper: keeper as ShopkeeperId, lang: "hinglish" })).arrayBuffer();
    writeFileSync(`public/voice/${keeper}-${i}.mp3`, Buffer.from(mp3));
  })));
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
