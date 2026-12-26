# Results

Everything below was measured, and the files are in [`evals/results`](../evals/results).

**Bluff meter** (`npm run eval:bluff`), on 187 held-out "final price" claims made by the app's own shopkeepers, 87 of them bluffs:

| Method | Brier score (lower is better) | Bluffs caught | Honest finals recognised |
|---|---|---|---|
| Always say the average rate | 0.259 | 100% | 0% |
| Prism asked "is it a bluff?" (our meter until 26 December) | 0.246 | 93% | 24% |
| Keyword rule | 0.194 | 84% | 69% |
| Price facts only, no Prism | 0.067 | 97% | 89% |
| Keyword rule with price facts | 0.060 | 95% | 94% |
| **Prism with price facts, used in the app** | **0.058** | 94% | 96% |

The old meter asked Prism for the answer directly, and it said "bluff" too often. Now Prism answers a smaller question: does this line push the buyer? It was right in 167 of 187 lines. Code then adds how far the price has come down and who is selling. The weights were fitted on 182 other claims and frozen before this test.

Two honest notes. Most of the gain comes from the price facts, and on these Hinglish lines Prism is about level with a keyword list. The list would need rewriting for every language, and Prism does not, but we have not measured the other languages. The weights also learn our own shopkeepers' price ranges, so **this does not measure real shopkeepers**. For that reason the live shop screen shows no bluff percentage.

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
