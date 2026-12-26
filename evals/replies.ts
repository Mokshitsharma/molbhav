/**
 * How the shopkeeper talks: 20 fixed deals through the real turn code and live models.
 *   npm run eval:replies -- before     writes evals/results/replies-before.json
 *   npm run eval:replies -- after
 *   npm run eval:replies -- report     judges both files together, blind, and prints the table
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createDeal } from "@/lib/engine/engine";
import { openingLine } from "@/lib/engine/reply";
import { sarvam } from "@/lib/sarvam/client";
import { finalFacts } from "@/lib/engine/bluff";
import { readSeller, visibleState } from "@/lib/sarvam/prism";
import type { Session } from "@/lib/server/session";
import { takeTurn, type Timed } from "@/lib/server/turn";
import { REPLY_DEALS } from "./reply-deals";

interface Row { deal: string; lang: string; keeper: string; turn: number; buyer: string; point: boolean; reply: string; replyBy: string; rejected: string | null; action: string; isFinal: boolean; repeatWord: boolean; repeatTwo: boolean; repeatEver: boolean; ms: number; bluff: { p: number; truth: boolean } | null }

/** A turn makes two or three chat calls, and the account allows 60 a minute. */
const GAP_MS = 2_600;
let next = 0;
const slot = async () => { const at = Math.max(Date.now(), next); next = at + GAP_MS; await new Promise((r) => setTimeout(r, at - Date.now())); };
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? Math.round((s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2) : 0; };

/** The first words, without marks. A price counts as one word whatever its amount. */
const start = (text: string, n: number) => text.toLowerCase().replace(/₹\s?[\d,]+/g, "₹").replace(/[^\p{L}\p{M}\p{N}₹\s]/gu, " ").trim().split(/\s+/).slice(0, n).join(" ");

async function run(name: string) {
  const rows: Row[] = [];
  const timed: Timed = async (_, f) => f();
  await Promise.all([0, 1, 2, 3].map(async (w) => {
    for (const [i, s] of REPLY_DEALS.entries()) {
      if (i % 4 !== w || (only && i % 5 !== 0)) continue;
      const deal = createDeal({ shopkeeperId: s.keeper, item: s.item, askingPrice: s.asking, targetPrice: s.target, random: ((i * 7919) % 1000) / 1000 });
      const opening = openingLine(s.keeper, s.asking, s.lang);
      let session: Session = { deal, lang: s.lang, recent: [{ who: "shopkeeper", text: opening }], turns: [] };
      const said = [opening];
      for (const [turn, raw] of s.lines.entries()) {
        if (session.deal.status !== "open") break;
        const buyer = raw.replace(/^\*/, "");
        await slot();
        const t0 = performance.now();
        const t = await takeTurn(session, buyer, null, timed);
        const ms = Math.round(performance.now() - t0);
        const last3 = said.slice(-3);
        session = t.next;
        let bluff: Row["bluff"] = null;
        const final = finalFacts(session.deal);
        if (final) {
          const r = await readSeller(visibleState(session), final).catch(() => null);
          if (r?.bluff != null) bluff = { p: r.bluff, truth: session.deal.claims.at(-1)!.bluff };
        }
        rows.push({
          deal: s.id, lang: s.lang, keeper: s.keeper, turn, buyer, point: raw.startsWith("*"), reply: t.reply, replyBy: t.debug.replyBy, rejected: t.debug.rejected, action: t.decision.action, isFinal: t.decision.isFinal,
          repeatWord: last3.some((x) => start(x, 1) === start(t.reply, 1)), repeatTwo: last3.some((x) => start(x, 2) === start(t.reply, 2)), repeatEver: said.some((x) => start(x, 2) === start(t.reply, 2)), ms, bluff,
        });
        said.push(t.reply);
      }
    }
  }));
  rows.sort((a, b) => a.deal.localeCompare(b.deal) || a.turn - b.turn);
  writeFileSync(`evals/results/replies-${name}.json`, JSON.stringify({ ranAt: new Date().toISOString(), rows }, null, 1));
  console.log(name, rows.length, "replies, median", median(rows.map((r) => r.ms)), "ms, rejected", rows.filter((r) => r.rejected).map((r) => r.rejected).join(" "));
}

/** Gemma 4 does not know which version a reply came from. The replies are shuffled together. */
async function judge(items: { buyer: string; reply: string }[]): Promise<boolean[]> {
  const res = await sarvam().chat.completionsV2({
    model: "gemma4", stream: false, temperature: 0, max_tokens: 400,
    messages: [
      { role: "system", content: "Each item has what a buyer said and what the shopkeeper replied, in Hindi, Hinglish or English. For each item answer true only if the reply clearly responds to the specific point the buyer raised (another shop's price, paying cash or UPI, a fault, buying many, being a regular customer, a fee, a free extra, or a question). Answer false if the reply only talks about price, or would fit any buyer line. Return JSON {\"answers\": [...]} with one boolean per item, in order." },
      { role: "user", content: JSON.stringify(items) },
    ],
    response_format: { type: "json_schema", json_schema: { name: "verdicts", strict: true, schema: { type: "object", additionalProperties: false, required: ["answers"], properties: { answers: { type: "array", items: { type: "boolean" } } } } } },
  }, { timeoutInSeconds: 30 });
  const { answers } = JSON.parse(res.choices[0]?.message?.content ?? "") as { answers: boolean[] };
  if (answers.length !== items.length) throw new Error("The judge skipped an item");
  return answers;
}

async function report() {
  const names = ["before", "after"].filter((n) => existsSync(`evals/results/replies-${n}.json`));
  const data = names.map((n) => (JSON.parse(readFileSync(`evals/results/replies-${n}.json`, "utf8")) as { rows: Row[] }).rows);
  const all = data.flatMap((rows, v) => rows.filter((r) => r.point && r.action !== "accept" && r.action !== "walk_away").map((r) => ({ v, r, ok: false })));
  // A fixed shuffle, so the report can be repeated.
  let seed = 7;
  const mixed = all.map((x) => ({ x, k: (seed = (seed * 16807) % 2147483647) })).sort((a, b) => a.k - b.k).map((y) => y.x);
  for (let i = 0; i < mixed.length; i += 8) {
    const part = mixed.slice(i, i + 8);
    (await judge(part.map(({ r }) => ({ buyer: r.buyer, reply: r.reply })))).forEach((ok, j) => { part[j]!.ok = ok; });
  }
  const pct = (a: number, b: number) => `${a}/${b} (${b ? Math.round((100 * a) / b) : 0}%)`;
  const line = (label: string, f: (rows: Row[], v: number) => string) => `| ${label} | ${data.map(f).join(" | ")} |`;
  const share = (k: "repeatWord" | "repeatTwo" | "repeatEver") => (rows: Row[]) => pct(rows.filter((r) => r[k]).length, rows.length);
  const out = [
    `| Check, 20 deals | ${names.join(" | ")} |`, `|---|${names.map(() => "---|").join("")}`,
    line("Replies", (r) => String(r.length)),
    line("Same first word as one of her last 3 lines", share("repeatWord")),
    line("Same first two words as one of her last 3 lines", share("repeatTwo")),
    line("Same first two words as any earlier line in the deal", share("repeatEver")),
    line("Answers the buyer's point (blind Gemma 4 judge)", (_, v) => pct(all.filter((x) => x.v === v && x.ok).length, all.filter((x) => x.v === v).length)),
    line("Rejected and replaced by a template", (r) => pct(r.filter((x) => x.rejected).length, r.length)),
    line("Why", (r) => Object.entries(Object.groupBy(r.filter((x) => x.rejected), (x) => x.rejected!)).map(([k, v]) => `${k} ${v!.length}`).join(", ") || "none"),
    line("Median delay, typed line to written reply", (r) => `${median(r.map((x) => x.ms))} ms`),
    line("Slowest tenth starts at", (r) => `${[...r.map((x) => x.ms)].sort((a, b) => a - b)[Math.floor(r.length * 0.9)]} ms`),
    line("Bluff meter Brier score (lower is better)", (r) => { const b = r.flatMap((x) => (x.bluff ? [x.bluff] : [])); return `${(b.reduce((n, x) => n + (x.p - Number(x.truth)) ** 2, 0) / b.length).toFixed(3)} on ${b.length}`; }),
  ].join("\n");
  writeFileSync("evals/results/replies.md", `# How the shopkeeper talks\n\n${new Date().toISOString()}. Typed lines, live models. Deals: evals/reply-deals.ts.\n\n${out}\n`);
  writeFileSync("evals/results/replies-judged.json", JSON.stringify(all.map((x) => ({ version: names[x.v], deal: x.r.deal, buyer: x.r.buyer, reply: x.r.reply, answered: x.ok })), null, 1));
  console.log(out);
}

/** "probe" plays 4 of the 20 deals, for a quick look. */
const only = process.argv[2] === "probe";
const mode = process.argv[2] ?? "";
(mode === "report" ? report() : run(mode || "after")).catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
