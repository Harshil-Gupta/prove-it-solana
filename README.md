# Prove It

Prove It is a Solana fact-checking agent that turns crypto price claims on X into shareable verdicts backed by observed swaps and finalized transactions.

[Try the live app](https://harshil-gupta.github.io/prove-it-solana/) · [Open the CHINESE evidence](https://harshil-gupta.github.io/prove-it-solana/?callAudit=9ee10fd8-bced-4f34-9d64-66ba74e9550f#call-audit) · [Download the full source](https://github.com/Harshil-Gupta/prove-it-solana/raw/refs/heads/main/prove-it-solana-source.zip)

Choose **Try CHINESE**, review the two public X posts and confirm the proposed price test. The resulting receipt links the observed trades and explains the limits of the search. The live demo requires no sign-in, wallet or API key.

## Run locally

Download and extract the source archive. It contains the application, tests, lockfile, screenshots, recorded examples and the full README. Use Node.js 24 or newer.

~~~sh
npm ci
npm start
~~~

Open http://127.0.0.1:3000. For a live investigation, copy .env.example to .env, add COINGECKO_API_KEY to that local file and restart. Set SOLANA_RPC_URL if you use an archival RPC provider. Run npm run check and npm test for local verification.

## How CoinGecko API is used

The TypeScript SDK queries Solana DEX pools, historical swaps and historical prices. The agent searches bounded time ranges, follows the provider cursor and narrows capped ranges when the available evidence calls for it. CoinGecko supplies trade-time USD valuations and swap quantities for the observed price multiples and gross proceeds.

[Market data by CoinGecko API](https://www.coingecko.com/en/api/)

## How Solana is used

The agent identifies a token by its exact mint, checks decisive swaps against finalized Solana transactions and links the signatures to Solana Explorer. When multiple candidate trades share a slot, the investigator can use finalized block order. Call it now can record a SHA-256 commitment to prediction terms via the Solana Memo program.

## Screenshots

![GME price and exit evidence](gme-evidence.png)

![Recorded agent investigation trace](agent-trace.png)
