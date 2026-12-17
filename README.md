# Gift Relay

An OpenClaw plugin and local matching desk for volunteer gift drives. A donor backs out. Which wish tags have to change? Can everyone still get something they asked for?

**[Try the interactive replay](https://emrebayramc.github.io/gift-relay/)** · **[Watch the 62-second demo](https://emrebayramc.github.io/gift-relay/entry/gift-relay.mp4)** · **[Inspect the live tool calls](entry/live-turn.json)**

![The four proposed swaps on the matching desk](entry/desk.png)

No sign-in. Holly House, its stock, and all twelve wish tags are fictional. The [standalone HTML](https://github.com/emrebayramc/gift-relay/releases/latest/download/gift-relay.html) also works offline.

## Two ways to try it

1. **No model:** open `index.html` from the repository or `gift-relay.html` from the release. The initial proposal is a recorded run, labeled **Sample replay**. View the tool calls, then select **Changes (4)**. Hold T03 with the pin. Two tags now have only one usable gift between them. Release it, review, approve, and print the four changed tags. Manual inventory changes, matching, imports and printing all run in the browser.
2. **Live:** use Node 24.24.0 and npm, with Ollama installed locally. In a separate terminal start `ollama serve` if it is not already running. Then:

```sh
ollama pull qwen3:4b-instruct
npm ci --ignore-scripts
npm start
```

Open **http://127.0.0.1:4187**. Use **New update > OpenClaw > Run OpenClaw**. Look for **Live run**. `PORT` changes the port. The CLI-only alternative is `npm run agent` or `npm run agent -- "G01 and G05 are no longer coming."` The CLI always uses a fresh copy of the synthetic drive. No OpenClaw account, global config, cloud model or paid service is needed. The thinking-only `qwen3:4b` is not the same model.

An interesting second test: without approving the sample, use **New update > Stock** to cancel **both G01 and G05**. There is no perfect match. Approve with gaps, then return G05 from Inventory. Compare the four new matches to the original proposal. Reset from **Holly House > Reset sample**.

## How it works

- [The launcher](scripts/agent.mjs) starts a fresh `openclaw agent --local` session with project-scoped configuration and only three allowed tools. Ollama serves the model locally. There is no gateway or shell tool. The model interprets the note, looks up stock, chooses a delta, sees validation errors, and requests review.
- [The native plugin](plugin/index.mjs) registers `relay_stock`, `relay_solve`, and `relay_stage`. Its input is a copy. An invalid simulation clears the prior draft. The agent cannot approve a plan. The browser recomputes it, including any user holds, and alone stores approvals. The agent does not see recipient names or other unrecognized JSON fields.
- [The solver](plugin/match.mjs) removes wrapped and held assignments, models each eligible gift as one column and adds a dummy gap option for every open tag. The Hungarian algorithm first maximizes coverage, then minimizes disturbed existing assignments, then minimizes the sum of zero-based wish ranks. Gaps and disruptions have progressively larger costs than every possible improvement to lower priorities combined. A listed alternative is acceptable, not necessarily the first choice.
- When a gap remains, an alternating search from all unmatched tags finds a set of tags with fewer available choices than members. Following each available gift to its current owner also explains why a direct swap won't help. Restoring any missing unit on that frontier creates a path to one more match. Nothing is bought or sent.

## Your own data

Use **Holly House > Import JSON**. Start with [the sample](sample/holly-house.json). Use synthetic or authorized, anonymized data only. Never put identifying details in notes, tags, or labels. An example:

```json
{
  "name": "Library drive",
  "gifts": [{"id":"G1","name":"Book"},{"id":"G2","name":"Puzzle"}],
  "tags": [{"id":"T1","wishes":["G1","G2"],"assigned":"G1","wrapped":false}],
  "missing": []
}
```

One ID per physical unit. Each tag lists only acceptable units in preference order. Use `null` for an unmatched tag. Only an assigned gift can be wrapped. `missing` contains unavailable IDs, never assigned ones. Use 1-200 gifts and 1-200 tags; IDs must be unique in each list, using uppercase letters, digits, hyphens or underscores (maximum 12 characters, starting with a letter or digit). Names are at most 50 characters. Use IDs in notes if two items share a name. For large catalogs or ambiguous notes use **Stock** to select exact IDs.

The desk is single-operator, not a multi-user database. Browser storage holds the current drive, pending plan, and up to 40 recent actions. Export the approved drive before replacing it. Local run data, including prompts, inputs, diagnostic logs and agent state, remains in `.local/turn-*` on the computer. Keep `.local`, `.runtime` and `node_modules` private. This is not an OS sandbox. A valid model interpretation can still be wrong; review the cancelled and returned IDs before approval. The optional NVIDIA track is not claimed.

## Reproduce the checks

`npm run build` produces `dist/index.html`; the root `index.html` is an identical release copy for GitHub Pages.

```sh
npm test
npx playwright install chromium
# Keep npm start running on the default port for these two:
npm run verify:ui
npm run film
```

The film command also requires `ffmpeg` and `ffprobe`, the local model, and a successful live run. It replaces the demo, screenshot, and [live receipts](entry/live-turn.json). It trims startup idle time, adds captions and synthesizes bell tones. `node scripts/cover.mjs` renders the cover from the built desk. `node scripts/capture.mjs` refreshes the separate [replay](sample/turn.json); rebuild afterward. Local models can take different paths. The checked-in replay records one rejected solve followed by a successful one.

Six tests include 500 seeded small drives checked against independent exhaustive enumeration. Browser checks exercise proposal, shortage, release, approval, reload, label selection, stock changes, activity, import and wrap status at five viewport widths. These are local checks on mock data, not measured field outcomes.

## Credits

Created for the [OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16) with OpenAI Codex assistance. OpenClaw 2026.12.14, Qwen3 4B Instruct via Ollama, `munkres-js` (Anna Henningsen's JavaScript port of Brian M. Clapper's implementation), React, Lucide, DM Sans and Fraunces via Fontsource, esbuild, Playwright and FFmpeg. Original illustrations and synthesized sounds. Third-party notices for the standalone desk are included in its HTML.
