/**
 * Uses every feature of the live site once, the way the page does, and prints PASS or FAIL.
 * "NO CREDITS" means the Sarvam account is empty, not that the feature is broken.
 *   npm run live-check                          the public site
 *   npm run live-check -- http://localhost:3000 your own copy
 * It costs about one bargain and one price search in Sarvam credits. It never sends feedback.
 */
import { PDFDocument, StandardFonts } from "pdf-lib";

const SITE = (process.argv[2] ?? "https://molbhav-six.vercel.app").replace(/\/$/, "");
const rows: { ok: boolean; name: string; note: string }[] = [];

async function check(name: string, run: () => Promise<string>) {
  const t = performance.now();
  try {
    const note = await run();
    rows.push({ ok: true, name, note: `${note} (${Math.round(performance.now() - t)} ms)` });
  } catch (e) {
    rows.push({ ok: false, name, note: e instanceof Error ? e.message : String(e) });
  }
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
async function post(path: string, body: object | FormData): Promise<any> {
  const form = body instanceof FormData;
  const r = await fetch(SITE + path, { method: "POST", signal: AbortSignal.timeout(40_000), body: form ? body : JSON.stringify(body), headers: form ? {} : { "Content-Type": "application/json" } });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} answered ${r.status} ${json.error ?? ""}`);
  return json;
}

const form = (fields: Record<string, string | Blob>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) if (typeof v === "string") f.set(k, v); else f.set(k, v, "clip.mp3");
  return f;
};
const need = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };

async function voice(speech: string): Promise<Blob> {
  const r = await fetch(`${SITE}/api/speak?t=${encodeURIComponent(speech)}`, { signal: AbortSignal.timeout(30_000) });
  need(r.ok, `/api/speak answered ${r.status} ${r.ok ? "" : await r.text()}`);
  const b = await r.blob();
  need(b.size > 2_000, `only ${b.size} bytes of sound`);
  return b;
}

const quote = { item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish" };

async function bargain() {
  let clip: Blob | null = null;
  let token = "";
  let finalSaid: string | undefined;
  await check("Start a bargain", async () => { const s = await post("/api/session", quote); token = s.token; clip = await voice(s.speech); return `voice ${clip.size} bytes`; });
  if (clip) {
    // The shopkeeper's own voice stands in for a person: it says the price, so the words can be checked.
    await check("Hear a voice", async () => { const r = await post("/api/turn", form({ token, audio: clip! })); need(r.heard, "heard nothing"); return `"${r.transcript}"`; });
    await check("Fill the form by voice", async () => JSON.stringify(await post("/api/brief", form({ audio: clip!, lang: "hinglish" }))));
  }
  await check("Typed bargain, scorecard, challenge link", async () => {
    const start = await post("/api/session", quote);
    let t = start.token as string, view = start.view;
    const talk: string[] = [];
    for (const say of ["3000 mein de do didi", "3300 de dunga, online sasta hai", "3500 le lo, abhi cash deta hoon", "Theek hai, deal pakki, de do"]) {
      const r = await post("/api/turn", form({ token: t, text: say }));
      t = r.token; view = r.view; talk.push(r.reply);
      if (view.status !== "open") break;
      if (r.saidFinal) finalSaid ??= t;
    }
    need(view.status !== "open", `deal still open: ${JSON.stringify(view)}`);
    const { card, lineBy, challenge } = await post("/api/coach", { token: t });
    need(card && challenge, "no scorecard or challenge link");
    const dare = await post("/api/challenge", { token: challenge });
    return `${view.status}, line by ${lineBy}, link for ${dare.item}, last reply "${talk.at(-1)}"`;
  });
  // She does not always say "final", so there may be nothing to read.
  if (finalSaid) await check("Bluff meter", async () => {
    const m = await post("/api/read", { token: finalSaid });
    need(m.bluff !== null, "no reading");
    return `${m.bluff}, ${m.tactic}`;
  });
}

async function regional() {
  await check("Bargain in Tamil", async () => {
    const s = await post("/api/session", { ...quote, lang: "ta" });
    const r = await post("/api/turn", form({ token: s.token, text: "3000 ரூபாய்க்கு தாருங்கள்" }));
    need(/[\u0B80-\u0BFF]/.test(r.reply), `not in Tamil: ${r.reply}`);
    return r.reply;
  });
}

async function shop() {
  await check("At the shop now, Hinglish to Tamil", async () => {
    const s = await post("/api/copilot", form({ setup: JSON.stringify({ item: "Mixer grinder", quoted: 4500, target: 3600, max: 4000, lang: "hinglish", theirs: "ta" }) }));
    need(s.say?.lang === "ta" && s.speech, "no Tamil line to play");
    const r = await post("/api/copilot", form({ token: s.token, text: "4200 last price", used: "yes" }));
    need(r.state === "ok" && r.current === 4200, `price not followed: ${r.state} ${r.current}`);
    return `"${r.move.line}" / "${r.say?.text}"`;
  });
}

async function sell() {
  await check("You be the shopkeeper", async () => {
    const s = await post("/api/sell", form({ setup: JSON.stringify({ good: "mixer", lang: "hinglish" }) }));
    const r = await post("/api/sell", form({ token: s.token, text: "Final price hai, isse kam nahi hoga" }));
    need(r.reply && r.claimed, "the final was not noticed");
    return `"${r.reply}"`;
  });
}

async function supply() {
  await check("For shop owners", async () => {
    const s = await post("/api/session", { ...quote, item: "Soap", quantity: 500, askingPrice: 32, targetPrice: 30, shopkeeperId: "stubborn" });
    const r = await post("/api/turn", form({ token: s.token, text: "ek rupaya kam karo" }));
    return `"${r.reply}"`;
  });
}

// Asks for a call link and stops there, so no call is made.
const call = () => check("Practise on a call (link only)", async () => {
  const s = await post("/api/session", quote);
  const r = await fetch(`${SITE}/api/call/link/x`, { headers: { "x-api-key": s.token }, signal: AbortSignal.timeout(15_000) });
  const json = await r.json().catch(() => ({}));
  need(r.ok && json.url, `the link answered ${r.status} ${json.error ?? ""}`);
  need((await post("/api/call/state", { token: s.token })).view.status === "open", "the call has no open deal");
  return "link given";
});

const market = () => check("Check the price online", async () => {
  const { offers } = await post("/api/market", { item: "Prestige mixer grinder 500W" });
  need(offers.length, "no offers found");
  return `${offers.length} offers, first ${JSON.stringify(offers[0]).slice(0, 160)}`;
});

const bill = () => check("Check a bill", async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([420, 420]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  ["SAMPLE BILL (test)", "Item            Qty   Rate    Amount", "Mixer grinder   1     4500    4500", "Handling charge 1     300     300", "Total                         5000"]
    .forEach((text, i) => page.drawText(text, { x: 40, y: 360 - i * 32, size: 14, font }));
  const f = new FormData();
  f.set("file", new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }), "bill.pdf");
  const { job } = await post("/api/bill", f);
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 2_000));
    const r = await post("/api/bill/status", { job });
    if (r.state === "done") return `${r.bill.items.length} lines, total ${r.bill.total}`;
  }
  throw new Error("not read after 40 seconds");
});

const pages = () => check("Pages, lesson and connector", async () => {
  const paths = ["/", "/sell", "/supply", "/tricks", "/lab", "/feedback", "/lesson/hi.mp4", "/lesson/ta.mp4", "/opengraph-image.png"];
  const bad = (await Promise.all(paths.map(async (p) => ((await fetch(SITE + p)).ok ? "" : p)))).filter(Boolean);
  need(!bad.length, `not opening: ${bad.join(", ")}`);
  const r = await fetch(`${SITE}/api/mcp`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  need((await r.text()).includes("check_bill"), "the connector lists no tools");
  return `${paths.length} open`;
});

async function main() {
  await Promise.all([pages(), bargain(), regional(), shop(), sell(), supply(), call(), market(), bill()]);
  for (const r of rows) console.log(`${r.ok ? "PASS" : r.note.includes("no_credits") ? "NO CREDITS" : "FAIL"}  ${r.name}: ${r.note}`);
  const failed = rows.filter((r) => !r.ok).length;
  console.log(`\n${rows.length - failed} of ${rows.length} features work on ${SITE}`);
  if (rows.some((r) => r.note.includes("no_credits"))) console.log("The Sarvam account is out of credits. Any FAIL above may have the same cause, so top up and run this again.");
  if (failed) process.exitCode = 1;
}

void main();
