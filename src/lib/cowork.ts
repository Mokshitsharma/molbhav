/** Turns the CSV that Sarvam Cowork drafted into the phrasebook the app shows. */

const COLUMNS = {
  where: "situation",
  they: "shopkeeper_line_hinglish",
  you: "polite_reply_hinglish",
  theyEn: "shopkeeper_line_english",
  youEn: "polite_reply_english",
  why: "why_it_works",
} as const;
type Field = keyof typeof COLUMNS;
export type TrickRow = Record<Field, string>;
export type Trick = { name: string; rows: TrickRow[] };
/** Titles by Cowork's trick name. Changed lines by Cowork's situation. */
export type Edits = { titles: Record<string, string>; lines: Record<string, Partial<TrickRow>> };

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[""]];
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trimEnd();
  for (let i = 0; i < s.length; i++) {
    const row = rows[rows.length - 1]!;
    if (s[i] === '"') {
      if (quoted && s[i + 1] === '"') { row[row.length - 1] += '"'; i++; }
      else quoted = !quoted;
    } else if (s[i] === "," && !quoted) row.push("");
    else if (s[i] === "\n" && !quoted) rows.push([""]);
    else row[row.length - 1] += s[i];
  }
  return rows;
}

export function buildTricks(csv: string, edits: Edits): Trick[] {
  const [head, ...body] = parseCsv(csv);
  const unused = new Set(Object.keys(edits.lines));
  const tricks: Trick[] = [];
  for (const cells of body) {
    const cell = (name: string) => cells[head!.indexOf(name)] ?? "";
    const place = cell("situation");
    const row = Object.fromEntries(Object.entries(COLUMNS).map(([k, c]) => [k, cell(c)])) as TrickRow;
    unused.delete(place);
    Object.assign(row, edits.lines[place]);
    // The shopper types the only price, so a drafted line may never carry one.
    if (Object.values(row).some((v) => !v || /\d|₹/.test(v)) || !row.you.includes("{offer}") || !row.youEn.includes("{offer}")) throw new Error(`Check this line: ${place}`);
    const name = edits.titles[cell("trick")];
    if (!name) throw new Error(`No title for ${cell("trick")}`);
    const last = tricks.find((t) => t.name === name);
    if (last) last.rows.push(row);
    else tricks.push({ name, rows: [row] });
  }
  if (unused.size) throw new Error(`Edits for unknown lines: ${[...unused].join(", ")}`);
  return tricks;
}
