# Getting the price right in ten languages

A wrong number is the worst mistake this app can make, and our number parser only reads Hindi and English. So in the other nine languages:

- Saaras hears each clip twice, once in the buyer's language and once in English. The price must agree in both, and with what 105B understood. If not, the shopkeeper asks "did you say...?"
- Translated text never decides a price alone. In our first test Mayura changed "साढ़े तीन हज़ार" (3,500, written in words) in five of the nine languages, in four of them to 3,600. Prices now travel as digits, and a translation that changes one is thrown away.
- A reply with a price in words is rejected too, because the code cannot check it.

# Built to be fast and to scale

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

# Limits

- The menus, hints and scorecard are in your language too. Sarvam 105B wrote them, Hindi was partly rewritten by hand, and tests check that no sentence is missing and no number changed. Native speakers have not reviewed the other nine. The recorded demo and Strategy Lab are in English.
- Practice savings are not real savings. Real purchases are what users report themselves.
- The app does not know market prices by itself. **Check the price online** shows up to three prices it found today. They can be for another model or size, so open the link. The target is always your choice.
- Rate limits, cached audio and circuit breakers are kept in memory per server instance, so they are approximate.
- Speech is sent in clips at pauses, up to 3 early ones per turn. It is not streamed while you speak. iPhones that record MP4 skip the early start.
