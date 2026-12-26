# MolBhav (मोलभाव)

**Practise the bargain before you pay.** A voice bargaining coach for Indian shoppers in 10 Indian languages, Hinglish and English, built on Sarvam AI for the Sarvam Year-End Hackathon, track: Save More Money.

Try it: https://molbhav-six.vercel.app (no login; tap **Bargain now** and speak)

[<img src="docs/video.png" alt="Watch the MolBhav demo video, 2 min 6 s" width="480">](https://youtu.be/sLsf9yYDIbo)

**Demo video (2:06):** https://youtu.be/sLsf9yYDIbo. The real app, screen recorded on 26 December 2026, with animations beside it. Some waits are trimmed. All voices in it are AI-generated.

Shopkeepers say "final price" all the time. Often it is not final. MolBhav lets you practise against a shopkeeper who bluffs, shows you afterwards which "finals" were bluffs, and then helps you in a real shop.

## Try it in one minute

1. Open https://molbhav-six.vercel.app and tap **Bargain now**. The sample is a mixer grinder at ₹4,500, and you want it for ₹3,600.
2. Say "दीदी, तीन हज़ार में दे दो", or type it.
3. When she says "final", look at the bluff meter and offer a little more. Close the deal.
4. The scorecard shows which "finals" were bluffs, and what to say next time.
5. Tap **Challenge a friend**. Open the link in another tab and try to beat your own price.

No microphone? Typing works at any time, even while the mic is listening. There is also a recorded demo: on the home page, tap **Play the recorded demo**, just below the shopkeeper's price tag.

## What it does

1. **Bargain by voice** with one of three shopkeepers in Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Hinglish or English. You can interrupt them. A bluff meter wakes up when they say "final". Every new deal gets its own secret lowest price, so the same item can end differently next time.
2. **Get a scorecard**: price reached, bluffs caught and missed, best line, biggest mistake, and a better line. Try again and compare.
   **Replay this moment**: next to a bluff you missed, go back to just before you answered it. Same shopkeeper, same secret lowest price. Replays are labelled, and never count as an attempt or a challenge result.
   **Beat my bargain**: send the deal to a friend. They get the same shopkeeper and the same secret lowest price, in their own language, and the app shows who did better. The link carries the deal encrypted, with no names and nothing either of you said. It works for seven days.
3. **Check a bill**: photograph a quote. It finds add-on charges and checks the adding up, then gives you three things to say. You confirm every number.
4. **At the shop now**: with the shopkeeper's permission, tap to hear their line and get one line to say back. It never goes above your maximum and never suggests a lie.
   **In another language**: pick what the shopkeeper speaks. You read what they said in your language, and the phone says your line aloud in theirs.
5. **Skip the typing**: say "saree, he wants 2,000, I want it for 1,500" in your language, or photograph the price tag, and the form fills itself. You check it before you start.
   **Check the price online**: a search agent finds what the item costs today, with links, in about 5 to 8 seconds. Tap a price to make it your target. On 26 December it found prices for 10 of 10 everyday items, and gave none for two nonsense ones.
6. **Keep a New Year savings goal**: report what you really paid and watch it add up through the year. Practice deals never count. The app also remembers which tricks you fall for, such as being hurried, and picks the next shopkeeper and tip to match. This stays in your browser.
7. **Watch a 26-second lesson** on three steps to bargain, in Hindi or Tamil, with captions.
8. **Practise on a hands-free call (beta)** with Gupta ji, in Hindi, Hinglish or English. No buttons, and you can interrupt.
9. **You be the shopkeeper**: swap sides. You get a secret lowest price and sell to an AI buyer. Say "final price" in your own voice, and Prism guesses if you mean it. At the end you see which bluffs fooled it.
10. **Strategy Lab**: 7,500 simulated bargains that compare five ways to bargain.

On a phone you can add MolBhav to the home screen and open it like an app. The savings goal, lesson, tricks and Strategy Lab are under **More ways to practise and save** on the home page.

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
  B -.->|9 languages: second hearing<br/>in English| D
  T[One spoken sentence] --> U[Dictate] --> W[Item, their price,<br/>your price]
  X[Price tag photo] --> Y[Gemma 4 on Token Factory] --> W
  W --> D
  I[Bill photo or PDF] --> J[Document AI Extract] --> K[Bill checks in TypeScript]
  Q[Item name] --> R[Sarvam Managed Agent<br/>searches the web] --> V{Is the price<br/>on that page?} -->|yes| W
  M[Cowork agent] --> N[MolBhav connector] --> K
  N --> O[Tricks phrasebook<br/>drafted in Cowork]
```

**Models never set a price.** The engine in `src/lib/engine` does all the arithmetic. If a reply contains another price, it is thrown away for a template. So is a reply that contradicts the engine, such as "my price does not change" in a line that lowers it.

Eleven Sarvam products, each doing one job:

| Sarvam product | Used for | Code |
|---|---|---|
| Saaras `saaras:v4` | Hears the buyer and, in the shop, the shopkeeper. Code-mix mode for Hinglish | [stt.ts](src/lib/sarvam/stt.ts) |
| Sarvam 105B `sarvam-105b-conversations` | Labels what the buyer meant as checked JSON, and words the engine's decision in the buyer's language | [chat.ts](src/lib/sarvam/chat.ts) |
| Bulbul `bulbul:v4-flash` | Streams three shopkeeper voices and the earphone voice, with local voices where Bulbul has them | [tts.ts](src/lib/sarvam/tts.ts) |
| Prism `sarvam-prism` | Estimates if a "final" is a bluff, and names the pressure being used. In **You be the shopkeeper** it judges your own "final" | [prism.ts](src/lib/sarvam/prism.ts) |
| Document AI Extract | Reads bills and quotes from a photo or PDF | [docai.ts](src/lib/sarvam/docai.ts) |
| Token Factory `gemma4` | Reads a price tag photo. Also takes over within the same turn when 105B is down or slow | [chat.ts](src/lib/sarvam/chat.ts) |
| Dictate | Turns one spoken sentence into the item, their price and your price | [dictate.ts](src/lib/sarvam/dictate.ts) |
| Dubbing API (Content Studio) | Dubs the 26-second bargaining lesson from Hindi, with captions. Tamil so far | [dub-lesson.ts](scripts/dub-lesson.ts) |
| Voice Agents | Runs the hands-free practice call. Our engine still sets every price: [how it works](docs/voice-agent.md) | [Call.tsx](src/components/Call.tsx), [call routes](src/app/api/call) |
| Cowork: Managed Agents | Runs the agent behind **Check the price online**. It searches the web for what an item costs today. Code then checks every price against the page it came from | [its instructions](src/lib/sarvam/price-agent.ts), [agents.ts](src/lib/sarvam/agents.ts), [market.ts](src/lib/engine/market.ts) |
| Cowork: the app | Drafted all 40 lines of the [tricks phrasebook](https://molbhav-six.vercel.app/tricks). `npm run cowork` builds that page from [the file Cowork wrote](cowork/shopkeeper-tricks.csv) and [our edits to 10 lines](cowork/edits.json). A Cowork agent can also call MolBhav through our connector, for bargaining lines and bill checks: [how it works](cowork/README.md) | [connector](src/app/api/mcp/route.ts), [its tools](src/lib/server/connector.ts), [cowork.ts](src/lib/cowork.ts), [cowork-tricks.ts](scripts/cowork-tricks.ts), [Tricks.tsx](src/components/Tricks.tsx) |
| Mayura and Sarvam Translate | Reads typed lines, and puts hints and shop advice into the buyer's language | [translate.ts](src/lib/sarvam/translate.ts) |

### Getting the price right in ten languages

A wrong number is the worst mistake this app can make, and our number parser only reads Hindi and English. So in the other nine languages:

- Saaras hears each clip twice, once in the buyer's language and once in English. The price must agree in both, and with what 105B understood. If not, the shopkeeper asks "did you say...?"
- Translated text never decides a price alone. In our first test Mayura changed "साढ़े तीन हज़ार" (3,500, written in words) in five of the nine languages, in four of them to 3,600. Prices now travel as digits, and a translation that changes one is thrown away.
- A reply with a price in words is rejected too, because the code cannot check it.

## Results

Everything below was measured, and the files are in `evals/results`.

<!-- TODO (Mokshit): replace "5 to 10" and "9 out of 10" with the exact number of testers and their ratings from the Google Form. -->
**First users** (December 2026): 5 to 10 people tried the app and rated it 9 out of 10 on average in a Google Form. This is a small early test, not a formal study.

**Bluff meter** on 187 held-out "final price" claims made by the app's own shopkeepers, 87 of them bluffs. The question wording was picked earlier, on other claims.

| Method | Brier score (lower is better) | AUC |
|---|---|---|
| Always say the average rate | 0.259 | 0.50 |
| **Keyword rule** | **0.192** | 0.77 |
| Prism, as used in the app | 0.246 | 0.77 |

This is worse than before. On 26 December we made honest finals more common, ran the test again on new claims, and Prism now loses to a simple keyword rule. It catches 93% of bluffs but recognises only 24% of honest finals, so it says "bluff" too often. Its old score was 0.135, on 198 claims of which 71% were bluffs. Treat the meter as a hint, not an answer. The shopkeepers' habits are part of the game and are described to Prism, so **this does not measure real shopkeepers**. For that reason the live shop screen shows no bluff percentage.

**You be the shopkeeper** is a game, and Prism's guesses in it are not measured on real people. We picked the question on a few lines we wrote ourselves. Prism is told a rule of the game, that the lowest price is 18% to 42% below the first, but never your number. In those lines a calm "final" was believed once the price was about 18% down, and hurry or "I am losing money" was doubted at every price we tried. The guess only decides if the buyer believes you. Every price still comes from the code.

**How often "final" is a bluff** (`npm run eval:finals`), 5,000 simulated deals with low, fair and high first offers: 62% (Sunita didi 65%, Gupta ji 65%, Raju bhai 56%). Before 26 December it was 85%, so "it is always a bluff" was nearly a winning guess. An honest final now appears in 47% of deals that last 4 to 6 turns, up from 21%. When the buyer opens high, 96% are still bluffs, because the price is still far above her lowest.

**Strategy Lab** (simulated, `npm run lab`): buyers who kept bargaining politely after "final" got 5.8 points more discount than buyers who believed it (95% interval 5.6 to 6.1).

**Scripted negotiations**, 20 deals and 80 Hinglish lines, typed, labelled before the first run, live models:

| Check | Result |
|---|---|
| Intent correct | 78/80 (keyword rules get intent and amount right in 71/80) |
| Offer amount correct | 77/80 |
| Replies used as the model wrote them | 76/79 |
| Replies replaced by a template | 3, of which 2 had a wrong price |
| Wrong price shown, floor broken, or price rose | 0 |

One line it misread: "sava do hazaar" (2,250) was heard as 2,500. When the model and our own number parser disagree, the shopkeeper asks "did you say...?" instead of guessing.

**How the shopkeeper talks** (`npm run eval:replies`), 20 typed deals and 100 replies, before and after we changed her prompt and checks on 26 December:

| Check | Before | After |
|---|---|---|
| Starts with the same word as one of her last 3 lines | 51% | 0% |
| Answers the point the buyer made, by a blind Gemma 4 judge | 17/41 | 35/41 |
| Replies replaced by a template | 25% | 12% |
| Median delay, typed line to written reply | 191 ms | 255 ms |

The answers vary from run to run: with almost the same code, the run before this one scored 40/41 on answering the point.

**Nine more languages** (`npm run eval:languages`), 54 spoken lines, 6 in each language, through the full chain of live models:

| Check | Result |
|---|---|
| Intent correct | 54/54 |
| Price correct, spoken as words | 54/54 |
| Replies used as the model wrote them | 53/54 (one left out the price, so a template was used) |

The speech came from Bulbul voices and the lines were written by Sarvam 105B, so this is clean audio, not a test with real speakers. Native speakers have not reviewed the wording yet. The bluff meter was only tested in Hinglish.

**Voice delay**, from your last word to the shopkeeper's reply, on the hosted site in Chrome on a laptop with recorded clips (25 Dec): median 1.5 s, slowest 2.3 s over 10 measured turns. The first version took about 2.9 s, because it waited 1.5 s in silence before it started. Four of the 10 turns had a 0.7 s hesitation inside the price ("तीन हज़ार… पाँच सौ"). In four other turns with that clip, two hosted and two local, we checked the text and the price was read as 3,500 every time. The Wi-Fi dropped during two more turns, which are not in these figures: a second connection got both answers after about 3 s. Phones on mobile data are not measured yet.

**Load** (`npm run load`, one server process on a laptop, with Sarvam replaced by a local stand-in that answers after similar delays): 400 people bargaining at once, twice, no errors, p95 1.44 s from sending a clip to the first byte of the reply audio. Above that, an earlier run on this laptop was uneven: 500 passed once and failed once. Real capacity also depends on Sarvam's rate limits, which this test does not touch.

The two newer features were tested the same way (`npm run load -- --newer`), timed to the end of the reply audio. With 400 people at once there were no errors: p95 0.69 s for **You be the shopkeeper** and 1.34 s for a shop in another language.

**Hands-free call** (25 Dec): in a scripted call the shopkeeper's voice started 1.1 to 1.4 s after the buyer stopped, over 3 replies. In a second call, in Chrome on the hosted site with a computer-voiced buyer, the price tag matched the engine at every step up to the deal. No real person, phone or English call has been tested yet.

**Sarvam down** (same test, every call failing, 200 people typing): all 237 lines still got a correct template reply, p95 0.03 s. The app tried each of the two models once in those 10 seconds instead of making everyone wait. Voice needs Sarvam, so the page then offers typing and a recorded demo.

## Built to be fast and to scale

| Idea | What it does here |
|---|---|
| Speculative execution | 0.35 s into a pause the reply is already being worked out, in the bargain, in **You be the shopkeeper** and in the shop helper. If you keep talking, it is thrown away. Safe, because the deal lives in a token and only moves when the page keeps the new one |
| End of turn by meaning | "3500 में दे दो" is answered after a short pause. After "तीन हज़ार…" it waits longer, because "पाँच सौ" may follow |
| Overlapping model calls | Keyword rules guess the meaning at once, so the reply is worded while the model checks. A wrong guess is worded again. When you say "final" as the shopkeeper, both possible answers are worded while Prism decides which one fits. That cut the server's time for a typed line from about 0.45 s to 0.25 s (median of 16 lines each) |
| Streaming and prefetch | Bulbul audio streams, and starts loading before your turn has officially ended |
| Thinking sound | If the reply is late, the shopkeeper says "हम्म…" |
| Rescue connection | Phones change networks. If a turn hangs for 2.5 s, a second try races it over a separate connection. If the network is gone, three more tries follow over about 6 s, so a short drop does not end the deal. Audio has its own rescue after 3 s |
| Hedged request | If Saaras has not answered in 1.2 s, a second request races the first |
| Backup model | If Sarvam 105B fails or takes over 3 s, Gemma 4 on the Token Factory does the same job in the same turn |
| Circuit breaker | After 5 failures in a row a Sarvam service is skipped for 10 s, then tried once. At most 100 calls to each service at a time |
| No shared state | No database and no sticky sessions, so any server can take any turn. The host adds servers as needed |

## Privacy and safety

- Every voice you hear is AI-generated by Bulbul, and the screens say so.
- The API key stays on the server. There is no database and no login. Your history stays in your browser.
- **Check the price online** sends only the item's name to a Sarvam Managed Agent, and deletes that session afterwards. It never sees your target or the shopkeeper's price.
- The Cowork connector runs plain code, with no model, and stores nothing. It never sees a deal or its lowest price.
- Voice clips, photos and bills go to Sarvam for processing. This app does not store them. Sarvam's documentation lists an 8-day retention window for Document AI.
- The hands-free call is different: it runs on Sarvam Voice Agents, which keeps a record of each call. The call screen says so before you start. During a call the encrypted deal, with no audio, waits in the host's cache for up to ten minutes.
- The hidden lowest price travels only inside an encrypted token, so the browser cannot read it.
- Feedback you choose to send goes to a Google Form that only the maker reads. The app does not keep a copy.
- Text inside a bill or a sentence is treated as data. It cannot change the engine's rules.
- Requests are rate limited per visitor, and rounds, clip length and file size are capped.

## Limits

- The menus, hints and scorecard are in your language too. Sarvam 105B wrote them, Hindi was partly rewritten by hand, and tests check that no sentence is missing and no number changed. Native speakers have not reviewed the other nine. The recorded demo and Strategy Lab are in English.
- Practice savings are not real savings. Real purchases are what users report themselves.
- The app does not know market prices by itself. **Check the price online** shows up to three prices it found today. They can be for another model or size, so open the link. The target is always your choice.
- Rate limits, cached audio and circuit breakers are kept in memory per server instance, so they are approximate.
- Speech is sent in clips at pauses, up to 3 early ones per turn. It is not streamed while you speak. iPhones that record MP4 skip the early start.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local`. Fill in `SARVAM_API_KEY` and `SESSION_SECRET`. The third key is only for the hands-free call. `FEEDBACK_FORM` is optional: without it, the feedback screen stays hidden.
3. `npm run dev`, then open http://localhost:3000

| Command | What it does |
|---|---|
| `npm test` | Engine, number, language, bill, copilot, connector and API tests. No key needed |
| `npm run lab` | Strategy Lab. No key needed |
| `npm run load` | Load and outage test. No key needed, run `npm run build` first |
| `npm run smoke` | One live call to each model used in a turn |
| `npm run eval:languages` | 54 spoken lines in nine languages against the live models |
| `npm run ui-text` | Translates new screen text into the ten languages |
| `npm run native-lines` | Rewrites the backup lines for those languages |
| `npm run eval` | 20 scripted negotiations against the live models |
| `npm run eval:bluff` | The held-out bluff meter test |
| `npm run eval:finals` | How often "final" is a bluff. No key needed |
| `npm run eval:replies` | 20 typed deals that check how the shopkeeper talks |
| `npm run price-agent` | Puts the price agent live in your own Sarvam account. Run it once if you use your own key |
| `npm run cowork` | Builds the tricks phrasebook from the file Cowork wrote |

## License

[MIT](LICENSE)
