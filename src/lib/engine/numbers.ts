/**
 * Deterministic parser for spoken Indian prices in Roman Hindi, Devanagari and
 * English: "dhai sau", "साढ़े तीन हज़ार", "3.5k", "2 lakh 40 hazaar".
 */

export interface Amount {
  /** Value in rupees. When `ambiguous`, this is only what was literally said. */
  value: number;
  /** True when the listener should confirm before using the value. */
  ambiguous: boolean;
}

export interface ParseOptions {
  /** Return every number, including "2 kg" or "10%". Used to police replies. */
  strict?: boolean;
}

// Index = value. Variants are separated by "|".
const UNITS: string[] = [
  "zero|शून्य", "ek|one|एक", "do|two|दो", "teen|tin|three|तीन", "char|chaar|four|चार",
  "paanch|panch|paach|five|पांच|पाँच", "chhe|chhah|chey|six|छह|छः|छे|छ", "saat|seven|सात",
  "aath|eight|आठ", "nau|nine|नौ", "das|dus|ten|दस", "gyarah|gyaarah|eleven|ग्यारह",
  "barah|baarah|twelve|बारह", "terah|thirteen|तेरह", "chaudah|fourteen|चौदह",
  "pandrah|pandra|fifteen|पंद्रह|पन्द्रह", "solah|sola|sixteen|सोलह", "satrah|satra|seventeen|सत्रह",
  "atharah|athara|eighteen|अठारह", "unnis|nineteen|उन्नीस", "bees|bis|twenty|बीस",
  "ikkis|इक्कीस", "bais|baees|बाईस|बाइस", "teis|teyis|तेईस|तेइस", "chaubis|चौबीस",
  "pachis|pachees|पच्चीस|पचीस", "chhabbis|छब्बीस", "sattais|सत्ताईस|सत्ताइस",
  "atthais|अट्ठाईस|अट्ठाइस|अठाईस", "untis|unatis|उनतीस|उन्तीस", "tees|thirty|तीस",
  "ikattis|iktis|इकतीस|इकत्तीस", "battis|बत्तीस", "taintis|tetis|तैंतीस|तेतीस", "chauntis|चौंतीस",
  "paintis|पैंतीस", "chhattis|छत्तीस", "saintis|सैंतीस", "adtis|अड़तीस", "untalis|unchalis|उनतालीस",
  "chalis|chaalis|forty|चालीस", "iktalis|इकतालीस", "bayalis|बयालीस", "taintalis|तैंतालीस",
  "chauvalis|chavalis|चौवालीस|चवालीस", "paintalis|पैंतालीस", "chhiyalis|छियालीस", "saintalis|सैंतालीस",
  "adtalis|अड़तालीस", "unchas|उनचास", "pachas|pachaas|fifty|पचास", "ikyavan|इक्यावन", "bavan|बावन",
  "tirpan|तिरपन|तिरेपन", "chauvan|चौवन", "pachpan|पचपन", "chhappan|छप्पन", "sattavan|सत्तावन",
  "atthavan|अट्ठावन|अठावन", "unsath|उनसठ", "sixty|साठ", "iksath|इकसठ", "basath|बासठ", "tirsath|तिरसठ",
  "chausath|चौंसठ|चौसठ", "painsath|पैंसठ", "chhiyasath|छियासठ", "sadsath|सड़सठ", "adsath|अड़सठ",
  "unhattar|उनहत्तर", "sattar|seventy|सत्तर", "ikhattar|इकहत्तर", "bahattar|बहत्तर", "tihattar|तिहत्तर",
  "chauhattar|चौहत्तर", "pachhattar|pichhattar|पचहत्तर|पिचहत्तर", "chhihattar|छिहत्तर", "satattar|सतहत्तर",
  "athattar|अठहत्तर", "unasi|उनासी|उन्यासी", "assi|eighty|अस्सी", "ikyasi|इक्यासी", "bayasi|बयासी",
  "tirasi|तिरासी", "chaurasi|चौरासी", "pachasi|पचासी", "chhiyasi|छियासी", "sattasi|सत्तासी",
  "atthasi|अट्ठासी|अठासी", "navasi|नवासी", "nabbe|ninety|नब्बे", "ikyanve|इक्यानवे", "banve|बानवे",
  "tiranve|तिरानवे", "chauranve|चौरानवे", "pachanve|pichanve|पचानवे|पंचानवे", "chhiyanve|छियानवे",
  "sattanve|सत्तानवे", "atthanve|अट्ठानवे", "ninyanve|निन्यानवे",
];

const MULTIPLIERS: Record<number, string> = {
  100: "sau|sou|hundred|सौ",
  1000: "hazaar|hazar|hajar|hajaar|hazzar|thousand|हजार",
  100000: "lakh|lac|laakh|लाख",
};

const FRACTIONS: Record<string, string> = {
  sava: "sava|savaa|sawa|सवा",
  dedh: "dedh|derh|डेढ",
  dhai: "dhai|dhaai|adhai|ढाई|अढाई|ढाइ",
  sadhe: "sadhe|saadhe|sade|saade|saadhey|साढे",
  paune: "paune|pone|pauney|पौने|पौन",
};

const RUPEE = new Set(["rs", "inr", "rupaye", "rupaya", "rupay", "rupee", "rupees", "rupye", "रुपये", "रुपए", "रूपये", "रुपया", "रु"].map(canon));
const NON_PRICE = new Set(
  ["%", "percent", "pratishat", "परसेंट", "प्रतिशत", "kg", "kilo", "किलो", "gram", "ग्राम", "litre", "liter", "लीटर",
    "piece", "pieces", "pcs", "पीस", "saal", "साल", "year", "years", "month", "months", "mahine", "महीने", "din", "दिन",
    "day", "days", "minute", "minutes", "मिनट", "ghante", "घंटे", "star", "watt", "वाट", "jar", "jars", "जार",
    "baar", "बार", "log", "लोग", "dukan", "दुकान"].map(canon),
);

type Token =
  | { t: "num"; v: number; digits: boolean; word: string }
  | { t: "mul"; v: number }
  | { t: "frac"; k: string }
  | { t: "rupee" }
  | { t: "range" }
  | { t: "word"; w: string };

/** Strip nukta and case so हज़ार/हजार and साढ़े/साढे compare equal. */
function canon(s: string): string {
  return s.normalize("NFD").replace(/\u093c/g, "").toLowerCase().normalize("NFC");
}

const NUM = new Map<string, number>();
UNITS.forEach((v, n) => v.split("|").forEach((w) => NUM.set(canon(w), n)));
const MUL = new Map<string, number>();
for (const [n, v] of Object.entries(MULTIPLIERS)) v.split("|").forEach((w) => MUL.set(canon(w), Number(n)));
const FRAC = new Map<string, string>();
for (const [k, v] of Object.entries(FRACTIONS)) v.split("|").forEach((w) => FRAC.set(canon(w), k));

function tokenize(text: string): Token[] {
  const s = canon(text)
    // Digits sit at the same place in every Indian script block, from Devanagari to Malayalam.
    .replace(/[\u0966-\u0d6f]/g, (d) => ((d.charCodeAt(0) - 0x966) % 0x80 < 10 ? String((d.charCodeAt(0) - 0x966) % 0x80) : d))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/₹/g, " rs ")
    .replace(/%/g, " % ");
  const raw = s.match(/\d+(?:\.\d+)?|%|[a-z]+|[\u0900-\u0963\u0970-\u097f]+|[-–—]|[^\s]/g) ?? [];
  const out: Token[] = [];
  raw.forEach((w, i) => {
    const prev = out[out.length - 1];
    const next = raw[i + 1];
    if (/^\d/.test(w)) out.push({ t: "num", v: Number(w), digits: true, word: w });
    else if (MUL.has(w)) out.push({ t: "mul", v: MUL.get(w)! });
    // "3.5k", but not the "k" in "aap k liye".
    else if (w === "k" && prev?.t === "num" && prev.digits) out.push({ t: "mul", v: 1000 });
    // "teen so" is a common spelling of "teen sau"; plain "so" is English.
    else if ((w === "so" || w === "सो") && (prev?.t === "num" || prev?.t === "frac")) out.push({ t: "mul", v: 100 });
    else if (FRAC.has(w)) out.push({ t: "frac", k: FRAC.get(w)! });
    // Roman "saath" is 60 or "with". Only a following multiplier makes it 60.
    else if ((w === "saath" || w === "sath") && next && MUL.has(next)) out.push({ t: "num", v: 60, digits: false, word: w });
    else if (NUM.has(w)) out.push({ t: "num", v: NUM.get(w)!, digits: false, word: w });
    else if (RUPEE.has(w)) out.push({ t: "rupee" });
    else if (/^[-–—]$/.test(w) || w === "se" || w === "से" || w === "to") out.push({ t: "range" });
    else out.push({ t: "word", w });
  });
  return out;
}

const isGive = (t: Token | undefined) => t?.t === "num" && (t.word === "do" || t.word === "दो");

/** "18 rupees 50 paise" and "50 paise" become ₹18.50 and ₹0.50. */
const HALF = "(\\d{1,2}|pachaa?s|fifty|पचास)";
const PAISE = "(?:paise|paisa|paisey|पैसे|पैसा)";
const RUPEES_PAISE = new RegExp(`(\\d+)\\s*(?:rs|rupees?|rupaye|रुपये|रुपए|रुपया)\\s*(?:and |aur |और )?${HALF}\\s*${PAISE}`, "gi");
const ONLY_PAISE = new RegExp(`${HALF}\\s*${PAISE}`, "gi");
const asPaise = (w: string) => (/^\d/.test(w) ? w.padStart(2, "0") : "50");
const joinPaise = (text: string) => text.replace(RUPEES_PAISE, (_, r: string, p: string) => ` ₹${r}.${asPaise(p)} `).replace(ONLY_PAISE, (_, p: string) => ` ₹0.${asPaise(p)} `);

export function parseAmounts(text: string, opts: ParseOptions = {}): Amount[] {
  const tokens = tokenize(joinPaise(text));
  const found: Amount[] = [];
  let i = 0;

  while (i < tokens.length) {
    const start = i;
    let total = 0;
    let unit: number | null = null;
    let lastMul = Infinity;
    let hadMul = false;
    let hadFrac = false;
    let digits = false;
    let ambiguous = false;
    let hadAny = false;

    for (; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.t === "frac") {
        if (unit !== null) break;
        const nx = tokens[i + 1];
        if (tk.k === "dedh") unit = 1.5;
        else if (tk.k === "dhai") unit = 2.5;
        else if (nx?.t === "num") {
          unit = nx.v + (tk.k === "sadhe" ? 0.5 : tk.k === "sava" ? 0.25 : -0.25);
          i++;
        } else if (nx?.t === "mul" && tk.k !== "sadhe") unit = tk.k === "sava" ? 1.25 : 0.75;
        else break;
        hadFrac = hadAny = true;
      } else if (tk.t === "num") {
        const nextIsMul = tokens[i + 1]?.t === "mul";
        // "teen hazaar do" means "give 3000", not 3002.
        if (isGive(tk) && !nextIsMul && (hadMul || unit !== null)) break;
        if (unit !== null) {
          const tens = !digits && !tk.digits && unit >= 20 && unit % 10 === 0 && tk.v > 0 && tk.v < 10;
          if (tens) unit += tk.v;
          else if (nextIsMul && !digits && !tk.digits) {
            // "do teen hazaar": a range, not a price.
            unit = tk.v;
            ambiguous = true;
          } else break;
        } else {
          if (hadMul && tk.v >= lastMul) break;
          unit = tk.v;
        }
        digits ||= tk.digits;
        hadAny = true;
      } else if (tk.t === "mul") {
        if (unit === null && hadMul) break;
        if (tk.v >= lastMul) break;
        total += (unit ?? 1) * tk.v;
        unit = null;
        lastMul = tk.v;
        hadMul = hadAny = true;
      } else break;
    }

    if (!hadAny) {
      i = Math.max(i, start) + 1;
      continue;
    }

    const value = Math.round((total + (unit ?? 0)) * 100) / 100;
    const next = tokens[i];
    const beforeRupee = tokens[start - 1]?.t === "rupee";
    // In "I can do ₹4,100" the sign belongs to the number after it.
    const after = tokens[i + 1]?.t;
    const rupee = beforeRupee || (next?.t === "rupee" && after !== "num" && after !== "frac");
    const nonPrice = !rupee && next?.t === "word" && NON_PRICE.has(next.w);

    // "3000 se 3500" / "3000-3500": neither end is a firm offer.
    const nextNum = tokens[i + 1]?.t === "rupee" ? tokens[i + 2] : tokens[i + 1];
    if (next?.t === "range" && (nextNum?.t === "num" || nextNum?.t === "frac")) ambiguous = true;
    if (tokens[beforeRupee ? start - 2 : start - 1]?.t === "range" && found.length > 0 && found[found.length - 1].ambiguous) ambiguous = true;

    if (hadFrac && !hadMul && !rupee) ambiguous = true;

    // Bare small words ("ek minute", "de do") are ordinary speech, not prices.
    const smallWord = !digits && !hadMul && !hadFrac && !rupee && value <= 20;
    const keep = opts.strict ? !smallWord : !smallWord && !nonPrice && value > 0;
    if (keep) found.push({ value, ambiguous });
    if (i === start) i++;
  }
  return found;
}

/**
 * Buyers drop the scale: "saadhe teen" or "35" for 3500. Suggest the most
 * plausible reading so the shopkeeper can ask, never so it is silently used.
 */
export function suggestScaled(value: number, currentPrice: number): number | null {
  const options = [10, 100, 1000, 100000]
    .map((m) => Math.round(value * m))
    .filter((v) => v <= currentPrice && v >= currentPrice * 0.3);
  return options.length ? Math.max(...options) : null;
}

export function formatRupees(n: number): string {
  // Only a rate for one piece has 50 paise in it. Anything finer is an average, shown in whole rupees.
  const paise = Number.isInteger(n) || !Number.isInteger(n * 2) ? 0 : 2;
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: paise, maximumFractionDigits: paise });
}
