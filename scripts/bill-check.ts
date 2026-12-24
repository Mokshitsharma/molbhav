/** Live check of Document AI on the sample bill. Costs about one rupee. */
import { readFileSync } from "node:fs";
import { billTips, readBill, threeLines, withoutAddOns } from "@/lib/engine/bill";
import { checkExtract, startExtract } from "@/lib/sarvam/docai";

async function main() {
  const t0 = Date.now();
  const id = await startExtract(readFileSync("public/sample/bill.jpg"), "bill.jpg", "image/jpeg");
  for (;;) {
    const r = await checkExtract(id);
    if (r.state === "done") {
      const bill = readBill(r.result);
      console.log(JSON.stringify(r.result), "\n", bill, "\n", billTips(bill).map((t) => t.title), threeLines(bill), withoutAddOns(bill), `\n${Date.now() - t0} ms`);
      return;
    }
    if (r.state === "failed") throw new Error("Extraction failed");
    if (Date.now() - t0 > 90_000) throw new Error("Timed out");
    await new Promise((d) => setTimeout(d, 2000));
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message.slice(0, 500) : e); process.exitCode = 1; });
