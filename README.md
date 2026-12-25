# MolBhav (मोलभाव)

**Practise the bargain before you pay.** A voice bargaining coach for Indian shoppers, built on Sarvam AI for the Sarvam Year-End Hackathon, track: Save More Money.

Try it: https://molbhav-six.vercel.app (no login; tap **Bargain now** and speak)

Shopkeepers say "final price" all the time. Often it is not final. MolBhav lets you practise against a shopkeeper who bluffs, shows you afterwards which "finals" were bluffs, and then helps you in a real shop.

## What it does

1. **Bargain by voice** with one of three shopkeepers in Hindi, Hinglish or English. You can interrupt them. A bluff meter wakes up when they say "final".
2. **Get a scorecard**: price reached, bluffs caught and missed, best line, biggest mistake, and a better line. Try again and compare.
3. **Check a bill**: photograph a quote. It finds add-on charges and checks the adding up, then gives you three things to say. You confirm every number.
4. **At the shop now**: with the shopkeeper's permission, tap to hear their line and get one line to say back. It never goes above your maximum and never suggests a lie.
5. **Strategy Lab**: 7,500 simulated bargains that compare five ways to bargain.

## How it works

```mermaid
flowchart LR
  A[Your voice] --> B[Saaras v4<br/>speech to text]
  B --> C[Sarvam 105B<br/>what did they mean?]
  C --> D{{Engine in TypeScript<br/>decides move and price}}
  D --> E[Sarvam 105B<br/>words the decision]
  E --> F{Price check}
  F -->|same price| G[Bulbul v4 Flash<br/>speaks]
  F -->|any other price| H[Template line] --> G
  D -.-> P[Sarvam Prism<br/>is this final a bluff?]
  I[Bill photo or PDF] --> J[Document AI Extract] --> K[Bill checks in TypeScript]
```

**Models never set a price.** The engine in `src/lib/engine` does all the arithmetic. If a reply contains another price, it is thrown away for a template.

| Sarvam product | Used for |
|---|---|
| Saaras `saaras:v4` | Hears the buyer and, in the shop, the shopkeeper. Code-mix mode for Hinglish |
| `sarvam-105b-conversations` | Labels what the buyer meant as checked JSON, and words the engine's decision |
| Bulbul `bulbul:v4-flash` | Streams three shopkeeper voices and the earphone voice |
| Prism `sarvam-prism` | Estimates if a "final" is a bluff, and names the pressure being used |
| Document AI Extract | Reads bills and quotes from a photo or PDF |

## Results

Everything below was measured, and the files are in `evals/results`.

**Bluff meter** on 198 held-out "final price" claims made by the app's own shopkeepers. The question wording was picked on 214 other claims.

| Method | Brier score (lower is better) | AUC |
|---|---|---|
| Always say the average rate | 0.213 | 0.50 |
| Keyword rule | 0.195 | 0.65 |
| **Prism, as used in the app** | **0.135** | **0.88** |

It catches 94% of bluffs but recognises only 37% of honest finals, so it leans towards "bluff". An earlier version adjusted Prism's score with a small fitted curve. It did slightly worse on this same test (0.140), so it was removed. Our first question wording was worse than guessing. The shopkeepers' habits are part of the game and are described to Prism, so **this does not measure real shopkeepers**. For that reason the live shop screen shows no bluff percentage.

**Strategy Lab** (simulated, `npm run lab`): buyers who kept bargaining politely after "final" got 3.7 points more discount than buyers who believed it (95% interval 3.4 to 3.9).

**Scripted negotiations**, 20 deals and 80 Hinglish lines, typed, labelled before the first run, live models:

| Check | Result |
|---|---|
| Intent correct | 78/80 (keyword rules get intent and amount right in 71/80) |
| Offer amount correct | 77/80 |
| Replies used as the model wrote them | 75/79 |
| Replies replaced by a template | 4, of which 2 had a wrong price |
| Wrong price shown, floor broken, or price rose | 0 |

One line it misread: "sava do hazaar" (2,250) was heard as 2,500. When the model and our own number parser disagree, the shopkeeper asks "did you say...?" instead of guessing.

**Voice delay**, from your last word to the shopkeeper's reply, on the hosted site in Chrome on a laptop with recorded clips (25 Dec): median 1.5 s, slowest 2.3 s over 10 measured turns. The first version took about 2.9 s, because it waited 1.5 s in silence before it started. Four of the 10 turns had a 0.7 s hesitation inside the price ("तीन हज़ार… पाँच सौ"). In four other turns with that clip, two hosted and two local, we checked the text and the price was read as 3,500 every time. The Wi-Fi dropped during two more turns, which are not in these figures: a second connection got both answers after about 3 s. Phones on mobile data are not measured yet.

**Load** (`npm run load`, one server process on a laptop, with Sarvam replaced by a local stand-in that answers after similar delays): 400 people bargaining at once, no errors, p95 0.80 s from sending a clip to the first byte of the reply audio. Above that, results on this laptop were uneven: 500 passed once and failed once. Real capacity also depends on Sarvam's rate limits, which this test does not touch.

**Sarvam down** (same test, every call failing, 200 people typing): all 233 lines still got a correct template reply, p95 0.06 s. The app tried Sarvam once in those 10 seconds instead of making everyone wait. Voice needs Sarvam, so the page then offers typing and a recorded demo.

## Built to be fast and to scale

| Idea | What it does here |
|---|---|
| Speculative execution | 0.35 s into a pause the reply is already being worked out. If you keep talking, it is thrown away. Safe, because the deal lives in a token and only moves when the page keeps the new one |
| End of turn by meaning | "3500 में दे दो" is answered after a short pause. After "तीन हज़ार…" it waits longer, because "पाँच सौ" may follow |
| Overlapping model calls | Keyword rules guess the meaning at once, so the reply is worded while the model checks. A wrong guess is worded again |
| Streaming and prefetch | Bulbul audio streams, and starts loading before your turn has officially ended |
| Thinking sound | If the reply is late, the shopkeeper says "हम्म…" |
| Rescue connection | Phones change networks. If a turn hangs for 2.5 s, a second try races it over a separate connection. Audio has the same rescue |
| Hedged request | If Saaras has not answered in 1.2 s, a second request races the first |
| Circuit breaker | After 5 failures in a row a Sarvam service is skipped for 10 s, then tried once. At most 100 calls to each service at a time |
| No shared state | No database and no sticky sessions, so any server can take any turn. The host adds servers as needed |

## Privacy and safety

- Every voice you hear is AI-generated by Bulbul, and the screens say so.
- The API key stays on the server. There is no database and no login. Your history stays in your browser.
- Voice clips and bills go to Sarvam for processing. This app does not store them. Sarvam's documentation lists an 8-day retention window for Document AI.
- The hidden lowest price travels only inside an encrypted token, so the browser cannot read it.
- Text inside a bill or a sentence is treated as data. It cannot change the engine's rules.
- Requests are rate limited per visitor, and rounds, clip length and file size are capped.

## Limits

- Practice savings are not real savings. Real purchases are what users report themselves.
- The app does not know market prices. The target always comes from you.
- Rate limits, cached audio and circuit breakers are kept in memory per server instance, so they are approximate.
- Speech is sent in clips at pauses, up to 3 early ones per turn. It is not streamed while you speak. iPhones that record MP4 skip the early start.
- No user study has been done yet.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in both values.
3. `npm run dev`, then open http://localhost:3000

| Command | What it does |
|---|---|
| `npm test` | Engine, number, language, bill, copilot and API tests. No key needed |
| `npm run lab` | Strategy Lab. No key needed |
| `npm run load` | Load and outage test. No key needed, run `npm run build` first |
| `npm run smoke` | One live call to each model used in a turn |
| `npm run eval` | 20 scripted negotiations against the live models |
| `npm run eval:bluff` | The held-out bluff meter test |
