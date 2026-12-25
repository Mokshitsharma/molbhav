/** Dubs the bargaining lesson with Sarvam's Dubbing API (Content Studio). About ₹17 a language. Pass codes: ta bn */
import { readFileSync, writeFileSync } from "node:fs";
import { SarvamAIClient, type SarvamAI } from "sarvamai";

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY! });
const langs = process.argv.slice(2);
/** Dubbing writes Odia as "or". */
const code = (l: string) => `${l === "od" ? "or" : l}-IN` as SarvamAI.DubbingLanguage;
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

async function main() {
  if (!langs.length) throw new Error("Name the languages, such as: ta bn");
  // The narrator is already an AI voice, so there is no person's voice to clone.
  const job = (await client.dubbing.create({ src_lang: "hi-IN", target_langs: langs.map(code), export_options: ["video", "srt"], voice_cloning: false, voice_id: "ishita", pace_preset: "normal", num_speakers: 1, job_name: "bargaining-lesson" })).data!;
  const put = await fetch(job.upload_url!, { method: "PUT", body: readFileSync("public/lesson/hi.mp4"), headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": "video/mp4" } });
  if (!put.ok) throw new Error(`Upload failed: ${put.status}`);
  await client.dubbing.start(job.job_id!);
  console.log("job", job.job_id);
  for (let i = 0; i < 120; i++) {
    await wait(5);
    const s = await client.dubbing.getLiveStatus(job.job_id!);
    const e = await client.dubbing.getExportStatus(job.job_id!).catch(() => null);
    console.log(JSON.stringify(s.data).slice(0, 200));
    const files = (JSON.stringify(e ?? {}).match(/"download_url":"/g) ?? []).length;
    if (files >= langs.length * 2 || /"failed"/.test(JSON.stringify(s.data))) { writeFileSync("notes/lesson/export.json", JSON.stringify(e, null, 1)); return; }
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
