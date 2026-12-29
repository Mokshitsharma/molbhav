<h1 align="center">MolBhav (मोलभाव)</h1>

<p align="center"><b>Practise the bargain before you pay.</b><br/>
A voice bargaining coach for Indian shoppers, in 10 Indian languages, Hinglish and English.<br/>
Built on Sarvam AI for the Sarvam Year-End Hackathon, track: Save More Money.</p>

<p align="center"><b>New Year resolution: in 2027, stop overpaying.</b><br/>
Set a savings goal, practise the bargain, then log what you really saved in the shop.</p>

<p align="center">
  <a href="https://molbhav-six.vercel.app"><b>Open the live app</b></a> (no login) ·
  <a href="https://youtu.be/sLsf9yYDIbo"><b>Watch the video, 2:06</b></a> ·
  <a href="#try-it-in-one-minute">Try it in one minute</a> ·
  <a href="#how-it-works">How Sarvam is used</a>
</p>

<p align="center">
  <a href="https://github.com/Mokshitsharma/molbhav/actions/workflows/checks.yml"><img alt="Checks" src="https://github.com/Mokshitsharma/molbhav/actions/workflows/checks.yml/badge.svg" /></a>
  <img alt="367 tests" src="https://img.shields.io/badge/tests-367_passing-2E6A45" />
  <img alt="11 Sarvam products" src="https://img.shields.io/badge/Sarvam_products-11-4453b8" />
  <img alt="12 language choices" src="https://img.shields.io/badge/languages-12-ff7a0e" />
  <img alt="19 testers, 9 out of 10" src="https://img.shields.io/badge/19_testers-9%2F10-bf3f0c" />
</p>

<table>
  <tr>
    <td width="300"><a href="https://molbhav-six.vercel.app"><img src="docs/shots/demo.webp" width="280" alt="A real bargain, sped up. The price of a mixer grinder falls from 4,500 rupees to 3,700, she says final twice, the bluff meter moves, and the scorecard shows that both finals were bluffs" /></a></td>
    <td>
      <h3>"Final price" is not always final</h3>
      <p>Shopkeepers say it all the time, and most of us believe it, or feel too shy to ask again. So we pay more than we had to.</p>
      <p>MolBhav lets you practise against a shopkeeper who bluffs, shows you afterwards which "finals" were bluffs, and then helps you in a real shop.</p>
      <p><b>In this run:</b> ₹4,500 came down to ₹3,700. She said "final" twice. Both were bluffs, and the buyer caught one.</p>
      <p><sub>The real app, typed instead of spoken, at about twice the speed. It has no sound: the <a href="https://youtu.be/sLsf9yYDIbo">video</a> has the voices, which are all AI-generated. The app has gained features since that video was made.</sub></p>
    </td>
  </tr>
</table>

## Try it in one minute

1. Open https://molbhav-six.vercel.app and tap **Bargain now**. The sample is a mixer grinder at ₹4,500, and you want it for ₹3,600.
2. Say "दीदी, तीन हज़ार में दे दो", or type it.
3. When she says "final", look at the bluff meter and offer a little more. Close the deal.
4. The scorecard shows which "finals" were bluffs. Tap **Replay this moment** to answer one again.
5. Scroll down to **Who did what in this deal** to see which Sarvam product did which job.

No microphone and no time? Tap the price tags at the top to hear a recorded bargain.

## For judges: run it with your own key

You need Node.js 22.12 or newer and one Sarvam API key.

1. `git clone https://github.com/Mokshitsharma/molbhav`, then `cd molbhav` and `npm install`
2. Copy `.env.example` to `.env.local` and paste your key after `SARVAM_API_KEY=`
3. `npm run price-agent`, once. It puts the agent behind **Check the price online** into your own Sarvam account
4. `npm run dev`, then open http://localhost:3000

That one key runs everything except **Practise on a call (beta)**, which needs a separate [Voice Agents](docs/voice-agent.md) key.

## Screens

<table>
  <tr>
    <td align="center" valign="top" width="25%"><img src="docs/shots/bargain.webp" width="190" alt="The bargain: She says final. The meter says 80% bluff" /><br/><sub><b>The bargain</b><br/>She says "final". The meter says 80% bluff</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/reveal.webp" width="190" alt="The bluff reveal: Which finals were bluffs, and what to say next time" /><br/><sub><b>The bluff reveal</b><br/>Which "finals" were bluffs, and what to say next time</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/work.webp" width="190" alt="Who did what: Each Sarvam product, counted in every deal" /><br/><sub><b>Who did what</b><br/>Each Sarvam product, counted in every deal</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/market.webp" width="190" alt="Prices online today: Found by a Sarvam agent, checked by code" /><br/><sub><b>Prices online today</b><br/>Found by a Sarvam agent, checked by code</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top" width="25%"><img src="docs/shots/bill.webp" width="190" alt="Check a bill: A ₹200 adding mistake, and add-on charges" /><br/><sub><b>Check a bill</b><br/>A ₹200 adding mistake, and add-on charges</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/shop.webp" width="190" alt="At the shop now: One line to say, in the shopkeeper's language" /><br/><sub><b>At the shop now</b><br/>One line to say, in the shopkeeper's language</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/sell.webp" width="190" alt="You be the shopkeeper: Say final. Can you fool the AI buyer?" /><br/><sub><b>You be the shopkeeper</b><br/>Say "final". Can you fool the AI buyer?</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/supply.webp" width="190" alt="For shop owners: ₹1 less on 500 pieces is ₹500" /><br/><sub><b>For shop owners</b><br/>₹1 less on 500 pieces is ₹500</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top" width="25%"><img src="docs/shots/tricks.webp" width="190" alt="8 shopkeeper tricks: What they say, and a polite reply" /><br/><sub><b>8 shopkeeper tricks</b><br/>What they say, and a polite reply</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/lab.webp" width="190" alt="Strategy Lab: 7,500 simulated bargains" /><br/><sub><b>Strategy Lab</b><br/>7,500 simulated bargains</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/hindi.webp" width="190" alt="Hindi: The whole app, not only the voice" /><br/><sub><b>Hindi</b><br/>The whole app, not only the voice</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/shots/home.webp" width="190" alt="The home page: No login, tap the price tags to hear a bargain" /><br/><sub><b>The home page</b><br/>No login. Tap the tags to hear a bargain</sub></td>
  </tr>
</table>

*Real screens from 27 December 2026. The bill is our own sample, and its total is ₹200 too high.*

## What it does

1. **Practise.** Bargain by voice with three shopkeepers who bluff, in 12 language choices. You can interrupt, and every deal has its own secret lowest price. Afterwards you see which "finals" were bluffs, your best line and your biggest mistake.
2. **Use it in a real shop.** In **At the shop now**, with permission, tap to hear the shopkeeper and get one line to say back. It never goes above your maximum and never suggests a lie. The phone can say it in the shopkeeper's language.
3. **Keep your New Year goal.** Set a savings goal on the home page and add what you really paid. Practice deals never count. The app remembers which tricks you fall for, and gives you those to practise next.

<details>
<summary><b>More tools</b>: price check, bill check, shop owners, challenges and more</summary>

| | |
|---|---|
| **Challenge a friend** | They get the same shopkeeper and the same secret price, in their own language |
| **Check the price online** | A search agent finds what the item costs today, with links. It found prices for 10 of 10 everyday items, and none for two nonsense ones |
| **Check a bill** | Photograph it. Finds add-on charges and adding mistakes, and gives you three things to say |
| **[For shop owners](https://molbhav-six.vercel.app/supply)** | Practise with a company salesman over the rate of your stock. Say "one rupee less" or "50 paise less", and see what it saves on the whole order: ₹1 on 500 pieces is ₹500 |
| **You be the shopkeeper** | Swap sides, say "final price" in your own voice, and see if you can fool the AI buyer |
| **Practise on a call (beta)** | A hands-free call with Gupta ji, in Hindi, Hinglish or English |

There is also a [phrasebook of 8 shopkeeper tricks](https://molbhav-six.vercel.app/tricks), a 26-second lesson, and a [Strategy Lab](https://molbhav-six.vercel.app/lab) with 7,500 simulated bargains.

</details>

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
  D -.-> P[Sarvam Prism<br/>does this line push you?] --> M2{{Bluff meter<br/>adds the price drop}}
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
| Prism `sarvam-prism` | Hears how hard a "final" pushes you and names the pressure. [Code](src/lib/engine/bluff.ts) turns that into the bluff meter. In **You be the shopkeeper** it judges your own "final" | [prism.ts](src/lib/sarvam/prism.ts) |
| Document AI Extract | Reads bills and quotes from a photo or PDF | [docai.ts](src/lib/sarvam/docai.ts) |
| Token Factory `gemma4` | Reads a price tag photo. Also takes over within the same turn when 105B is down or slow | [chat.ts](src/lib/sarvam/chat.ts) |
| Dictate | Turns one spoken sentence into the item, their price and your price | [dictate.ts](src/lib/sarvam/dictate.ts) |
| Dubbing API (Content Studio) | Dubs the 26-second bargaining lesson from Hindi, with captions. Tamil so far | [dub-lesson.ts](scripts/dub-lesson.ts) |
| Voice Agents | Runs the hands-free practice call. Our engine still sets every price: [how it works](docs/voice-agent.md) | [Call.tsx](src/components/Call.tsx), [call routes](src/app/api/call) |
| Cowork: Managed Agents | Runs the agent behind **Check the price online**. It searches the web for what an item costs today. Code then checks every price against the page it came from | [its instructions](src/lib/sarvam/price-agent.ts), [agents.ts](src/lib/sarvam/agents.ts), [market.ts](src/lib/engine/market.ts) |
| Cowork: the app | Drafted all 40 lines of the [tricks phrasebook](https://molbhav-six.vercel.app/tricks). `npm run cowork` builds that page from [the file Cowork wrote](cowork/shopkeeper-tricks.csv) and [our edits to 10 lines](cowork/edits.json). A Cowork agent can also call MolBhav through our connector, for bargaining lines and bill checks: [how it works](cowork/README.md) | [connector](src/app/api/mcp/route.ts), [its tools](src/lib/server/connector.ts), [cowork.ts](src/lib/cowork.ts), [cowork-tricks.ts](scripts/cowork-tricks.ts), [Tricks.tsx](src/components/Tricks.tsx) |
| Mayura and Sarvam Translate | Reads typed lines, and puts hints and shop advice into the buyer's language | [translate.ts](src/lib/sarvam/translate.ts) |

In nine languages Saaras hears each clip twice, and the price must agree both times. [How we get prices right, and how it stays fast](docs/engineering.md).

## Results

**First users** (December 2026): 19 people tried the app and rated it 9 out of 10 on average in a Google Form. This is a small early test, not a formal study.

| What we measured | Result |
|---|---|
| Automatic tests, run by GitHub on every push | 367, all pass |
| Wrong price shown, or lowest price broken, in 20 scripted deals | 0 |
| Spoken prices understood in nine languages (computer voices) | 54 of 54 |
| Bluff meter on 187 unseen "final" claims by our own shopkeepers | 94% of bluffs caught, 96% of honest finals recognised |
| From your last word to the shopkeeper's reply | median 1.5 s |
| People bargaining at once, with Sarvam replaced by a stand-in | 400, no errors |
| Discount from bargaining on after "final" (simulated) | 5.8 points more |

The full tables, the failures and what we have not tested are in [docs/results.md](docs/results.md).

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

- Practice savings are not real savings, and the shopkeepers' limits are not market prices.
- In a stock deal the company's lowest rate is 6% to 13% below its first rate. That is a game setting, not real trade data.
- Native speakers have reviewed none of the nine languages besides Hindi. The recorded demo and Strategy Lab are in English.
- Real shopkeepers, mobile data and noisy markets have not been measured yet. [More limits](docs/engineering.md#limits).

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local`. Fill in `SARVAM_API_KEY`. `SESSION_SECRET` is needed only on a live site. `SARVAM_VOICE_AGENTS_KEY` is only for the hands-free call. `FEEDBACK_FORM` is optional: without it, the feedback screen stays hidden.
3. `npm run dev`, then open http://localhost:3000

| Command | What it does |
|---|---|
| `npm test` | Engine, number, language, bill, copilot, connector and API tests. No key needed |
| `npm run lab` | Strategy Lab. No key needed |
| `npm run load` | Load and outage test. No key needed, run `npm run build` first |
| `npm run smoke` | One live call to each model used in a turn |
| `npm run live-check` | Uses the features of the live site once each, and says which work. Add `-- http://localhost:3000` for your own copy |
| `npm run eval:languages` | 54 spoken lines in nine languages against the live models |
| `npm run ui-text` | Translates new screen text into the ten languages |
| `npm run native-lines` | Rewrites the backup lines for those languages |
| `npm run eval` | 20 scripted negotiations against the live models |
| `npm run eval:bluff` | The held-out bluff meter test, from saved Prism answers. No key needed |
| `npm run fit:bluff` | Fits the meter on the tuning claims. No key needed |
| `npm run eval:finals` | How often "final" is a bluff. No key needed |
| `npm run eval:replies` | 20 typed deals that check how the shopkeeper talks |
| `npm run price-agent` | Puts the price agent live in your own Sarvam account. Run it once if you use your own key |
| `npm run cowork` | Builds the tricks phrasebook from the file Cowork wrote |

## License

[MIT](LICENSE)
