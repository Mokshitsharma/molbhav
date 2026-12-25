/**
 * How many people can one server hold? Sarvam is replaced by a local stand-in
 * that answers after delays like those we measured, so this spends no credits
 * and says nothing about Sarvam's own limits. Needs `npm run build` first.
 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { cpus } from "node:os";

const APP = 3211;
const FAKE = 3299;
/** The top level runs twice, because a laptop near its limit gives uneven results. */
const LEVELS = [50, 100, 250, 400, 400];
const SECONDS = 10;
/** Listening, thinking and talking between two turns. */
const GAP_MS = 8_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let down = false;
let calls = 0;
const unknown = new Set<string>();

const fake = createServer((req, res) => {
  const parts: Buffer[] = [];
  req.on("data", (c) => parts.push(c));
  req.on("end", async () => {
    calls++;
    const url = req.url ?? "";
    const json = (o: unknown) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
    if (down) { res.statusCode = 503; return json({ error: { message: "down" } }); }
    const jitter = 0.7 + Math.random() * 0.8;
    if (url.includes("speech-to-text")) { await sleep(200 * jitter); return json({ request_id: "x", transcript: "3500 में दे दो ना।", language_code: "hi-IN" }); }
    if (url.includes("text-to-speech")) { await sleep(250 * jitter); res.setHeader("content-type", "audio/mpeg"); return res.end(Buffer.alloc(30_000)); }
    if (url.includes("chat")) {
      await sleep(115 * jitter);
      const body = JSON.parse(Buffer.concat(parts).toString()) as { messages: { content: string }[] };
      const system = body.messages[0].content;
      const price = /exactly as (₹[\d,]+)/.exec(system)?.[1];
      const content = system.startsWith("You label") ? '{"intent":"offer","tactic":"none","offer":3500}' : `चलिए ${price ?? ""} ${system.includes('Use the word "final"') ? "यह final है।" : "बताइए।"}`;
      return json({ id: "x", object: "chat.completion", created: 1, model: "fake", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
    }
    if (url.includes("systemone")) { await sleep(150 * jitter); return json({ id: "x", object: "decision", created: 1, model: "fake", answers: { bluff: { type: "noul", noul: 0.6 }, tactic: { type: "choice", choice: "plain", probabilities: { plain: 1 } } } }); }
    if (url.includes("translate")) {
      await sleep(150 * jitter);
      const b = JSON.parse(Buffer.concat(parts).toString()) as { input: string; target_language_code: string };
      return json({ request_id: "x", source_language_code: "en-IN", translated_text: `${b.target_language_code === "ta-IN" ? "தமிழ்" : b.target_language_code === "hi-IN" ? "हिन्दी" : "Price"} ${(b.input.match(/₹?[\d,]*\d/g) ?? []).join(" ")}` });
    }
    unknown.add(url);
    res.statusCode = 404;
    json({});
  });
});

const at = (xs: number[], p: number) => Math.round([...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(xs.length * p) - 1)] ?? 0);
const clip = new Blob([new Uint8Array(12_000)], { type: "audio/webm" });
let visitors = 0;

async function level(users: number, seconds: number, typed: boolean) {
  const stop = Date.now() + seconds * 1000;
  const ms: number[] = [];
  const errors: Record<string, number> = {};
  let fallbacks = 0;
  const miss = (k: string) => { errors[k] = (errors[k] ?? 0) + 1; };

  const visit = async () => {
    await sleep(Math.random() * Math.min(GAP_MS, seconds * 800));
    while (Date.now() < stop) {
      const n = ++visitors;
      const headers = { "x-real-ip": `10.${n >> 16}.${(n >> 8) & 255}.${n & 255}` };
      try {
        const s = await fetch(`http://127.0.0.1:${APP}/api/session`, { method: "POST", headers, body: JSON.stringify({ item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish" }) });
        if (!s.ok) { miss(`session ${s.status}`); continue; }
        let { token } = (await s.json()) as { token: string };
        for (let i = 0; i < 4 && Date.now() < stop; i++) {
          const f = new FormData();
          f.set("token", token);
          if (typed) f.set("text", "3500 में दे दो ना।");
          else f.set("audio", clip, "turn");
          const t0 = performance.now();
          const r = await fetch(`http://127.0.0.1:${APP}/api/turn`, { method: "POST", headers, body: f, signal: AbortSignal.timeout(20_000) });
          const d = (await r.json()) as { token: string; speech: string; error?: string; view: { status: string }; debug: { replyBy: string } };
          if (!r.ok) { miss(`turn ${d.error}`); break; }
          if (typed) ms.push(performance.now() - t0);
          else {
            const a = await fetch(`http://127.0.0.1:${APP}/api/speak?t=${encodeURIComponent(d.speech)}`, { headers });
            const reader = a.body!.getReader();
            await reader.read();
            if (!a.ok) { miss(`speak ${a.status}`); break; }
            ms.push(performance.now() - t0);
            while (!(await reader.read()).done);
          }
          if (d.debug.replyBy === "template") fallbacks++;
          token = d.token;
          if (d.view.status !== "open") break;
          if (Date.now() + GAP_MS > stop) return;
          await sleep(GAP_MS * (0.75 + Math.random() * 0.5));
        }
      } catch (e) {
        miss(e instanceof Error ? e.message : "network");
        await sleep(500);
      }
    }
  };
  await Promise.all(Array.from({ length: users }, visit));
  return { users, turns: ms.length, p50: at(ms, 0.5), p95: at(ms, 0.95), p99: at(ms, 0.99), fallbacks, errors };
}

/** The two newer features: selling to the AI buyer, and a shop in another language. One request a turn, plus its audio. */
async function newer(users: number, seconds: number, path: "sell" | "copilot") {
  const stop = Date.now() + seconds * 1000;
  const ms: number[] = [];
  const errors: Record<string, number> = {};
  const setup = path === "sell" ? { good: "mixer", lang: "hinglish" } : { item: "Fan", quoted: 4500, target: 3000, max: 3900, lang: "hinglish", theirs: "ta" };
  await Promise.all(Array.from({ length: users }, async () => {
    await sleep(Math.random() * GAP_MS);
    while (Date.now() < stop) {
      const n = ++visitors;
      const headers = { "x-real-ip": `10.${n >> 16}.${(n >> 8) & 255}.${n & 255}` };
      const call = async (parts: Record<string, string | Blob>) => {
        const f = new FormData();
        for (const [k, v] of Object.entries(parts)) f.set(k, v);
        const r = await fetch(`http://127.0.0.1:${APP}/api/${path}`, { method: "POST", headers, body: f, signal: AbortSignal.timeout(20_000) });
        const d = (await r.json()) as { token: string; speech: string | null; error?: string };
        if (!r.ok) throw new Error(d.error);
        return d;
      };
      try {
        const { token } = await call({ setup: JSON.stringify(setup) });
        const t0 = performance.now();
        const d = await call({ token, audio: clip });
        if (!d.speech) throw new Error("no speech");
        const a = await fetch(`http://127.0.0.1:${APP}/api/speak?t=${encodeURIComponent(d.speech)}`, { headers });
        if (!a.ok) throw new Error(`speak ${a.status}`);
        await a.arrayBuffer();
        ms.push(performance.now() - t0);
      } catch (e) { const k = e instanceof Error ? e.message : "network"; errors[k] = (errors[k] ?? 0) + 1; }
      await sleep(GAP_MS * (0.75 + Math.random() * 0.5));
    }
  }));
  return { path, users, turns: ms.length, p50: at(ms, 0.5), p95: at(ms, 0.95), p99: at(ms, 0.99), errors };
}

async function main() {
  fake.listen(FAKE);
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(APP)], {
    env: { ...process.env, SARVAM_API_KEY: "fake", SARVAM_BASE_URL: `http://127.0.0.1:${FAKE}`, SESSION_SECRET: "load-test-secret-that-is-32-chars-long" },
    stdio: "ignore",
  });
  try {
    for (let i = 0; ; i++) {
      if (await fetch(`http://127.0.0.1:${APP}/`).then((r) => r.ok, () => false)) break;
      if (i > 40) throw new Error("The app did not start. Run npm run build first.");
      await sleep(250);
    }
    await level(10, 3, false); // warm up
    if (process.argv.includes("--newer")) {
      const rows = [];
      for (const path of ["sell", "copilot"] as const) for (const users of [100, 400]) { const r = await newer(users, SECONDS, path); console.log(JSON.stringify(r)); rows.push(r); }
      if (unknown.size) console.log("unknown paths", [...unknown]);
      writeFileSync("evals/results/load-newer.json", JSON.stringify({ ranAt: new Date().toISOString(), cpu: cpus()[0].model, cores: cpus().length, note: "Like load.json. Time is from sending a clip to the end of the reply audio.", gapMs: GAP_MS, rows }, null, 1));
      return;
    }
    down = true;
    await level(5, 2, true); // let the breakers open
    const before = calls;
    const outage = { ...(await level(200, SECONDS, true)), callsToSarvam: calls - before };
    console.log("outage, typed", JSON.stringify(outage));
    down = false;
    await sleep(10_500); // the breakers try again after 10 s
    await level(10, 3, false);
    const rows = [];
    for (const users of LEVELS) { const r = await level(users, SECONDS, false); console.log(JSON.stringify(r)); rows.push(r); }
    if (unknown.size) console.log("unknown paths", [...unknown]);
    writeFileSync("evals/results/load.json", JSON.stringify({ ranAt: new Date().toISOString(), cpu: cpus()[0].model, cores: cpus().length, note: "One server process on a laptop that also ran the test clients. Sarvam replaced by a local stand-in. Time is from sending a clip to the first byte of the reply audio.", gapMs: GAP_MS, rows, outage }, null, 1));
  } finally {
    app.kill();
    fake.close();
    fake.closeAllConnections();
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
