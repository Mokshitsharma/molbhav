/**
 * Fills src/ui/<language>.json with the text of the screens. Sarvam 105B translates, code checks
 * numbers, gaps and script, and a second call compares the meaning. Run it again after adding text:
 * only what is missing is translated. Pass language codes to limit it.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { SarvamAIClient } from "sarvamai";
import { LANGUAGE_NAMES, LANGUAGES, type Language } from "../src/lib/engine/languages";
import { uiProblem, uiStrings } from "./ui-strings";

/** Short labels that could mean several things. */
const NOTES: Record<string, string> = {
  "Buying stock for your shop?": "heading for a small shop owner who buys goods in bulk from a company to sell. Not the stock market",
  "Practise with a company salesman before the real one comes.": "for a shop owner. The salesman sells the company's goods to shops",
  "Practise getting a better rate for your stock": "for a shop owner. Rate: price for one piece. Stock: goods for the shop",
  "Own a shop? Bargain with the company": "heading for shop owners: bargain with the company that supplies their goods",
  "Bargain for the rate": "button: start bargaining over the price of one piece", "Rate you want (₹)": "the price for one piece the shop owner wants to pay",
  "Company's rate for one (₹)": "the price for one piece the company asks", "How many pieces": "how many pieces are ordered",
  "{amount} saved so far": "money saved by bargaining up to now", "Your rate would have saved {amount} more.": "if the deal had closed at the rate you wanted, you would have saved this much more",
  "Saving with ₹1 less per piece": "followed by an amount of money", "Saving with 50 paise less per piece": "followed by an amount of money",
  "Who comes to sell?": "choose which salesman comes to your shop to sell",
  "You be the shopkeeper": "title of a game: the user plays the shopkeeper and an AI plays the buyer",
  "Open my shop": "button: the user, as shopkeeper, starts the game", "Close my shop": "button: the user, as shopkeeper, stops the game",
  "Your secret lowest price": "the lowest price at which the user, as shopkeeper, may sell",
  Bluff: "one word on a price tag: this final price was a bluff. Use the word bluff",
  "First price": "label on a price tag: the first price the shopkeeper asked", "“Final price”": "label on a price tag: what the shopkeeper called the final price. Keep the quotes",
  "{amount} less after bargaining": "the price came down by this amount because of bargaining", "Listen to this practice bargain": "link that plays a recording of a practice bargaining talk",
  "It was a bluff.": "the opposite of: It was the truth", "No bluffs this time": "heading. Use the word bluff",
  "Round {n}/{all}": "which round of the game this is",
  "Buyer offers": "label above the amount the buyer offers", "your price now": "the price the user, as shopkeeper, asks now",
  "Did I fool the AI?": "button to see the result", "Practise as a buyer": "link: play as the buyer instead",
  Send: "button that sends the typed text", Say: "button that sends the buyer's typed line to the shopkeeper",
  Met: "table heading: how many times the user met this trick", "Fell for": "table heading: how many times the trick fooled the user", True: "the shopkeeper's 'final price' claim was true",
  "Please reduce the price a little.": "said by the buyer to the shopkeeper. Polite, natural, short. Do not reveal if the buyer is a man or a woman",
  "Please give it for {price}.": "said by the buyer to the shopkeeper. Polite, natural, short. Do not reveal if the buyer is a man or a woman",
  "This is more than I planned to spend.": "said by the buyer to the shopkeeper. Polite, natural, short. Do not reveal if the buyer is a man or a woman",
  "Replay": "label: this deal is a second go from an earlier moment", "Replay this moment": "button: go back to this moment of the bargain and answer it differently",
  "Last final: {n}%": "bluff meter reading for the previous time the shopkeeper said final price. Use the English word final",
  target: "the price the buyer wants to pay", maximum: "the most the buyer will pay", Item: "the product being bought", Done: "button that closes the screen",
  Start: "button that starts", Save: "button that saves what was paid", Back: "button to the previous screen", Patience: "how much patience the shopkeeper has left",
  "Leave shop": "button: the buyer walks away", "Quoted (₹)": "the price the shopkeeper asked", "Quoted price (₹)": "the price the shopkeeper asked", "First price (₹)": "the first price the shopkeeper asked",
  "family talk": "the shopkeeper calls the buyer brother or sister to create pressure", "being hurried": "the shopkeeper rushes the buyer", "Keep bargaining": "button: go back to the bargaining",
  "Bluff, caught": "the buyer noticed the bluff", "Bluff, missed": "the buyer believed the bluff",
  "You can agree at this price": "you can agree to the deal at this price now",
  "Time to walk away": "leave this shop without buying",
  "Practice savings {amount}": "a heading with a noun: savings made in practice, not real money",
  "Check these details before you start.": "look over what was filled into the form fields and correct it; not ticking boxes",
  "The app heard": "followed by what the app heard",
  "Deal at {price}": "heading: the deal was made at this price",
  "Get the next line to say, live": "the app gives the buyer the next sentence to say",
  "It means": "followed by a translation of a sentence", "The shopkeeper's language": "label above a list of languages",
  "The bluff reveal": "heading: which 'final price' claims were bluffs. Use the word bluff",
  "Bluffs: {n}. You caught {caught}.": "use the word bluff",
  "AI voice": "a voice made by AI",
  "Trick": "table heading: a shopkeeper's bargaining trick",
  "praising quality": "the shopkeeper praises the product",
  "hurrying you": "the shopkeeper rushes the buyer",
  "Listening to the shopkeeper": "status: the phone is listening now",
  "I bought it": "button",
  "I walked away": "button: the buyer left without buying. No gendered verb",
  "Wakes up at “final price”": "this gauge starts working when the shopkeeper says final price",
  "a calm “final”": "the shopkeeper says final price calmly",
  "The price can hardly go lower. Pay it or walk away.": "the price can hardly go lower",
  "You reported saving {amount} so far": "the user told the app about these savings",
  "I will ask first, and use typing if they say no.": "a checkbox the user ticks. No gendered verb",
  "Opening the shop…": "loading message",
  "Speaking… tap to interrupt": "the shopkeeper is speaking",
  "Listening… tap when done": "the app is listening to the user",
  "Thinking…": "the shopkeeper is thinking. No gendered verb",
  "Reading your bill…": "loading message. No gendered verb",
  "Quick, bluffs a lot": "describes a shopkeeper",
  "Proud, rarely lowers the price": "describes a shopkeeper who rarely lowers the price",
  "What works on {name}?": "heading. {name} is a shopkeeper: which way of bargaining gets a discount from this shopkeeper",
  "Buyers who agreed at the first “final” got only {discount}% off.": "these buyers paid the first price the shopkeeper called final, so their discount was small. Use the word final",
  "In {runs} simulated bargains, buyers who gave true reasons and then started to leave got {discount}% off on average.": "simulated bargains: bargaining talks run by a computer, not barter. The buyers really began to walk out of the shop. They did not pretend",
  "In {runs} simulated bargains, buyers who kept going and gave true reasons got {discount}% off on average.": "simulated bargains: bargaining talks run by a computer, not barter. Kept going: went on bargaining",
  "In {runs} simulated bargains, buyers who kept going after “final” got {discount}% off on average.": "simulated bargains: bargaining talks run by a computer, not barter. Kept going: went on bargaining",
  "Bluff meter": "a gauge of how likely the shopkeeper is bluffing. Use the word bluff",
};
const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY! });
async function ask(system: string, user: unknown, keys: string[], temperature: number): Promise<Record<string, string>> {
  const res = await client.chat.completionsV2({
    model: "sarvam-105b-conversations", stream: false, temperature, max_tokens: 4000,
    messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(user) }],
    response_format: { type: "json_schema", json_schema: { name: "text", strict: true, schema: { type: "object", additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])) } } },
  }, { timeoutInSeconds: 45, maxRetries: 4 });
  try { return JSON.parse(res.choices[0]?.message?.content ?? "{}"); } catch { return {}; }
}

const about = (texts: string[], from: Record<string, string>) => Object.fromEntries(texts.flatMap((s, i) => (from[s] ? [[`s${i}`, from[s]]] : [])));

async function batch(lang: Language, texts: string[]) {
  const { name } = LANGUAGE_NAMES[lang];
  const done: Record<string, string> = {};
  let todo = texts;
  const notes: Record<string, string> = {};
  for (let round = 0; round < 6 && todo.length; round++) {
    const id = (i: number) => `s${i}`;
    const keys = todo.map((_, i) => id(i));
    const out = await ask(
      `You translate the screens of a phone app into ${name}. In the app, an Indian shopper practises bargaining with a shopkeeper.\nWrite simple everyday ${name} in its own script, as in popular Indian apps. Common English words people really use (final, bill, bluff, app, photo) may stay, written in ${name} script.\nBe short, especially for buttons. Use the polite "you" and never guess if the user is a man or a woman.\nKeep every gap in curly braces, such as {amount}, exactly as it is, in English letters. Keep numbers, ₹, "Sarvam AI", "Sarvam", "Document AI", "JPG", "PNG", "PDF" and "MB" exactly as they are. Never drop a "not", "never" or "only". Do not add anything.\nLines written in Hindi are things the shopper says to a shopkeeper: write them the way a ${name} speaker would say them.\nReturn JSON with the same keys and only the translation.`,
      { translate: Object.fromEntries(todo.map((s, i) => [id(i), s])), what_it_means: about(todo, NOTES), fix_these: about(todo, notes) }, keys, round ? 0.6 : 0.2).catch(() => ({}) as Record<string, string>);
    const good: string[] = [];
    todo.forEach((s, i) => {
      const line = String(out[id(i)] ?? "").trim();
      const p = uiProblem(s, line, lang);
      if (p) notes[s] = `${p}. You wrote: ${line}`; else { done[s] = line; good.push(s); }
    });
    if (good.length) {
      const verdict = await ask(
        `You check ${name} translations of a bargaining app. For each key answer "ok" if a ${name} speaker would understand the same thing. Otherwise answer in under 12 English words what is wrong: a changed meaning, a lost "not", the wrong person doing the action, or a wrong word. Ignore style.`,
        { pairs: Object.fromEntries(good.map((s, i) => [id(i), { text: s, translation: done[s] }])), what_it_means: about(good, NOTES) }, good.map((_, i) => id(i)), 0).catch(() => ({}) as Record<string, string>);
      good.forEach((s, i) => {
        const v = verdict[id(i)] ?? "ok";
        // On the last round keep the checked line, and say so.
        if (!/^ok\b/i.test(v)) { if (round < 5) { notes[s] = `${v}. You wrote: ${done[s]}`; delete done[s]; } else console.log(`${lang} doubt | ${s} | ${done[s]} | ${v}`); }
      });
    }
    todo = todo.filter((s) => !(s in done));
  }
  todo.forEach((s) => console.log(`${lang} MISSING | ${s} | ${notes[s]}`));
  return done;
}

const all = uiStrings();
const only = process.argv.slice(2);
void Promise.all(LANGUAGES.filter((l) => l !== "hinglish" && l !== "en" && (!only.length || only.includes(l))).map(async (lang) => {
  const file = `src/ui/${lang}.json`;
  const old: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const have = Object.fromEntries(all.flatMap((s) => (old[s] && !uiProblem(s, old[s], lang) ? [[s, old[s]]] : [])));
  const need = all.filter((s) => !have[s]);
  const parts = await Promise.all(Array.from({ length: Math.ceil(need.length / 22) }, (_, i) => batch(lang, need.slice(i * 22, i * 22 + 22))));
  const words = Object.assign(have, ...parts);
  writeFileSync(file, JSON.stringify(Object.fromEntries(all.filter((s) => words[s]).map((s) => [s, words[s]])), null, 1) + "\n");
  console.log(lang, Object.keys(words).length, "/", all.length);
}));
