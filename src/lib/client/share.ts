import { formatRupees } from "@/lib/engine/numbers";
import type { Scorecard } from "@/lib/engine/score";

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, height: number, max: number) {
  const words = text.split(" ");
  let line = "";
  let n = 1;
  for (const w of words) {
    if (line && g.measureText(`${line} ${w}`).width > width) {
      if (n === max) { g.fillText(`${line}…`, x, y); return; }
      g.fillText(line, x, y);
      y += height;
      n++;
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  g.fillText(line, x, y);
}

/** A 1080 x 1080 scorecard, drawn on this device. Nothing is uploaded. */
export async function scoreImage(card: Scorecard, item: string, name: string): Promise<Blob | null> {
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const family = (...names: string[]) => [...names.map((n) => css.getPropertyValue(n)).filter(Boolean), "sans-serif"].join(", ");
  const display = family("--font-newsreader", "--font-tiro");
  const body = family("--font-hanken", "--font-mukta");
  const c = document.createElement("canvas");
  c.width = c.height = 1080;
  const g = c.getContext("2d");
  if (!g) return null;
  const ink = "#1f1f24";
  // The same light as the home page: saffron, then periwinkle, then white.
  g.fillStyle = "#fcfcfd"; g.fillRect(0, 0, 1080, 1080);
  const sky = g.createRadialGradient(540, -500, 420, 540, -500, 1300);
  for (const [at, colour] of [[0, "#ff7a0e"], [0.22, "#ff8f36"], [0.48, "#cbd0f5"], [0.75, "#e6eaff"], [1, "#fcfcfd"]] as const) sky.addColorStop(at, colour);
  g.fillStyle = sky; g.fillRect(0, 0, 1080, 1080);
  for (let x = 0; x < 1080; x += 108) { g.fillStyle = "#ffffff3d"; g.fillRect(x, 0, 54, 44); g.beginPath(); g.arc(x + 27, 44, 27, 0, Math.PI); g.fill(); }
  g.fillStyle = ink; g.textAlign = "center"; g.font = `500 60px ${display}`; g.fillText("मोलभाव MolBhav", 540, 150);
  g.textAlign = "left";
  g.font = `500 220px ${body}`; g.fillText(String(card.score), 70, 420);
  const w = g.measureText(String(card.score)).width;
  g.font = `500 66px ${body}`; g.fillText("/100", 84 + w, 420);
  g.font = `600 40px ${body}`; g.fillText(`Bargaining with ${name}`, 74, 495);
  const navy = g.createLinearGradient(0, 550, 0, 735);
  navy.addColorStop(0, "#3a3f5c"); navy.addColorStop(1, "#1e2033");
  g.fillStyle = navy; g.beginPath(); g.roundRect(70, 550, 940, 185, 32); g.fill();
  g.fillStyle = "#fff"; g.font = `600 38px ${body}`; wrap(g, card.quantity ? `${item}, ${card.quantity.toLocaleString("en-IN")} pieces` : item, 115, 617, 850, 44, 1);
  g.font = `400 66px ${display}`;
  g.fillText(card.finalPrice === null ? "No deal this time" : `${formatRupees(card.askingPrice)} to ${formatRupees(card.finalPrice)}`, 115, 696);
  g.fillStyle = ink; g.font = `600 46px ${body}`;
  const bluffs = card.claims.filter((x) => x.bluff);
  if (card.finalPrice !== null) g.fillText(`Practice savings ${formatRupees(card.practiceSavings * (card.quantity ?? 1))}`, 74, 810);
  if (bluffs.length) { g.fillStyle = "#bf3f0c"; g.fillText(`Bluffs caught: ${bluffs.filter((x) => x.caught).length} of ${bluffs.length}`, 74, 870); }
  g.fillStyle = ink; g.font = `400 40px ${body}`;
  if (card.bestLine) wrap(g, `Best line: “${card.bestLine.text}”`, 74, 935, 930, 48, 2);
  g.font = `400 30px ${body}`; g.fillText(`Practice deal, not real money. ${location.host}`, 74, 1045);
  return new Promise((r) => c.toBlob(r, "image/png"));
}

/** Share sheet on phones, download elsewhere. */
export async function shareScore(card: Scorecard, item: string, name: string): Promise<void> {
  const png = await scoreImage(card, item, name);
  if (!png) return;
  const file = new File([png], "molbhav-score.png", { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch { /* The user closed the sheet. */ }
    return;
  }
  const url = URL.createObjectURL(png);
  const a = document.createElement("a");
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
