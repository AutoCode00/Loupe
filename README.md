# Loupe

Look closer before you buy, sell or lend. Loupe turns close-up photos into a dated condition report on BOT Chain, mark by mark.

**ConditionReport on BOT Chain mainnet (677):** not deployed yet. Put the address here and in `web/.env` after step 1.

| Folder | What it is |
| --- | --- |
| `contracts/` | `ConditionReport.sol`: items, reports, countersignatures. Hardhat tests. |
| `worker/` | Cloudflare Worker: asks Claude for possible marks, stores photos and report files. |
| `web/` | The site and the app. Vite, plain JavaScript, GSAP, ethers, OpenSeadragon, Rive. |

## Go live

Do these in order. Try it on testnet first: set `VITE_CHAIN=testnet` in `web/.env` and get tBOT from the [faucet](https://faucet.botchain.ai/basic).

1. **Contract.** Run `cd web && npm ci && npm run dev`, open `http://localhost:5173/deploy` and press the button. MetaMask signs, so no private key goes into a file. Mainnet needs about 0.11 BOT for gas. Copy the address into `VITE_CONTRACT` in `web/.env`, and into this README.
2. **Worker.** Add your site's address to `ALLOWED_ORIGINS` in `worker/wrangler.jsonc`. Then:
   ```sh
   cd worker && npm ci
   npx wrangler login
   npx wrangler deploy                          # creates the KV store too
   npx wrangler secret put ANTHROPIC_API_KEY    # paste the key when asked
   ```
   Copy the worker's address into `VITE_WORKER`.
3. **Site.** Push to GitHub. In the repository's settings, open Pages and choose "GitHub Actions" as the source. Add your domain there, and set `VITE_SITE` to it. Each push to `main` that touches `web/` publishes the site.

## Work on it

```sh
cd contracts && npm ci && npm test       # contract tests
npm run build                            # compile, copy ABI and bytecode to web/
npm run dryrun                           # simulate the deployment on both BOT chains, sends nothing

cd worker && npm ci && npm test          # worker tests, no key needed
```

To run everything locally without a key or real coins, start each line in its own terminal:

```sh
cd contracts && npx hardhat node         # a local chain with ID 677
cd worker && npm run mock                # answers like the Claude API, on :8799
cd worker && npm run dev -- --var ANTHROPIC_API_KEY:dummy --var ANTHROPIC_BASE_URL:http://127.0.0.1:8799
cd web && VITE_RPC=http://127.0.0.1:8545 VITE_WORKER=http://localhost:8787 npm run dev
```

## How a report holds together

- The report is a JSON file. Its keccak256 fingerprint and its content ID go on chain with the grade and number of marks. The report page fetches the file, recomputes both, and shows nothing that doesn't match.
- Photos are named by their content, so a swapped photo gets a different name.
- The worker keeps the AI's answer for each photo. If a report leaves out a mark the AI saw, the report page says so. Declined marks are listed as "AI saw a possible mark here, owner says no".
- A report can't be edited. Publish a new one and compare.
- The owner of an item can't countersign its reports, and neither can the wallet that published the report. "Something differs" needs a note.

## Good to know

- The worker uses `claude-opus-5-6`, which requires 30-day data retention on the Anthropic account. If a request is declined by a safety filter, the API retries it on another Claude model (`fallbacks: "default"`). Both are set in `worker/src/look.js`.
- Limits per visitor: 12 looks and 40 uploads a minute, in `wrangler.jsonc`. The origin check stops other websites, not scripts, so also set a spending limit in the Claude Console.
- Photos live in Workers KV. They're addressed by content but not pinned to IPFS.
- The sample watch is a 3D model made for this site with `web/art/watch.py` in Blender. It isn't a real brand.
- `VITE_HASH=1 BASE=./ npm run build` makes a version with `#/` links for hosts that can't route a single-page site.
