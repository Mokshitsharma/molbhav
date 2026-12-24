# MolBhav

A voice bargaining coach for Indian shoppers. Built for the Sarvam Year-End Hackathon.

**Status, 25 Dec:** one full practice turn with one shopkeeper. The full README comes on 29 Dec.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in both values.
3. `npm run smoke` makes one live call to each Sarvam model used in a turn.
4. `npm run dev`, then open http://localhost:3000

`npm test` runs the engine, number, reply and API tests. It needs no key.

## How prices are controlled

Saaras hears the buyer, Sarvam 105B labels what they meant, and plain TypeScript in `src/lib/engine` sets the price.
Sarvam 105B then phrases that decision. A reply with any other price is thrown away for a template. Bulbul speaks it.
