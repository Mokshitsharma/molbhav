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
  const display = css.getPropertyValue("--font-baloo") || "sans-serif";
  const body = css.getPropertyValue("--font-mukta") || "sans-serif";
  const c = document.createElement("canvas");
  c.width = c.height = 1080;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#fbe9d0"; g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = "#0b4f4a"; g.fillRect(0, 0, 1080, 200);
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#fff6e6" : "#b3203a"; g.fillRect(i * 90, 0, 90, 40); g.beginPath(); g.arc(i * 90 + 45, 40, 45, 0, Math.PI); g.fill(); }
  g.textAlign = "center";
  g.fillStyle = "#f5ae1c"; g.font = `800 72px ${display}`; g.fillText("मोलभाव MolBhav", 540, 168);
  g.textAlign = "left";
  g.fillStyle = "#2a1712"; g.font = `800 230px ${display}`; g.fillText(String(card.score), 70, 440);
  const w = g.measureText(String(card.score)).width;
  g.font = `700 70px ${display}`; g.fillText("/100", 80 + w, 440);
  g.font = `600 40px ${body}`; g.fillText(`Bargaining with ${name}`, 74, 510);
  g.fillStyle = "#f5ae1c"; g.beginPath(); g.moveTo(70, 650); g.lineTo(100, 560); g.lineTo(1010, 560); g.lineTo(1010, 740); g.lineTo(100, 740); g.fill();
  g.fillStyle = "#2a1712"; g.font = `600 38px ${body}`; wrap(g, item, 130, 620, 840, 44, 1);
  g.font = `800 62px ${display}`;
  g.fillText(card.finalPrice === null ? "No deal this time" : `${formatRupees(card.askingPrice)} → ${formatRupees(card.finalPrice)}`, 130, 705);
  g.font = `700 46px ${body}`;
  const bluffs = card.claims.filter((x) => x.bluff);
  if (card.finalPrice !== null) g.fillText(`Practice savings ${formatRupees(card.practiceSavings)}`, 74, 810);
  if (bluffs.length) { g.fillStyle = "#b3203a"; g.fillText(`Bluffs caught: ${bluffs.filter((x) => x.caught).length} of ${bluffs.length}`, 74, 870); }
  g.fillStyle = "#2a1712"; g.font = `400 40px ${body}`;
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
