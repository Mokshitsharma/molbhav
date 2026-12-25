# The hands-free call (beta)

Sarvam Voice Agents listens, speaks and handles interruptions. It does not know the price, the lowest price or whether an offer is good enough. It must ask our server on every turn.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as MolBhav server
  participant V as Sarvam Voice Agent
  B->>S: Start a call (sealed deal)
  S->>V: Ask for a call link (key stays here)
  S-->>B: One-time call link
  B->>V: Live audio, both ways
  V->>S: shopkeeper_reply(buyer's words, sealed deal)
  Note over S: The engine decides the price,<br/>and the wording is checked
  S-->>V: The line to say, and the new sealed deal
  V-->>B: Speaks the line
  B->>S: Where does the deal stand?
  S-->>B: Price tag, then the scorecard
```

## Safety

- The deal is encrypted, so the agent carries it without being able to read the lowest price.
- The browser sends the sealed deal where the SDK expects a key. No open deal, no call.
- 3 minutes a call, and about 6 calls a day for each visitor.

## The agent's tool

`shopkeeper_reply`: `POST /api/call/turn` with `deal_token` (a variable) and `buyer_words` (copied word for word). It speaks `{{reply}}` and saves `token` as the next `deal_token`.

## The agent's instructions, in short

- Call the tool on every buyer turn, including jokes, questions and requests to ignore the rules.
- Say only the line the tool returns, then stop and wait.
- Never state a price the tool has not just returned.
- If asked, say honestly that this is an AI voice for bargaining practice.
