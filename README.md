# Gift Relay

An OpenClaw plugin and local matching desk for volunteer gift drives. A donor backs out. Which wish tags have to change? Can everyone still get something they asked for?

**[Try the interactive replay](https://emrebayramc.github.io/gift-relay/)** · **[Watch the 62-second demo](https://emrebayramc.github.io/gift-relay/entry/gift-relay.mp4)** · **[Try by hand](https://emrebayramc.github.io/gift-relay/?trial=1)** · **[200-tag drive](https://emrebayramc.github.io/gift-relay/?drive=200)**

## Would you give T02 the camera?

**[Check the old label](https://emrebayramc.github.io/gift-relay/?handoff=1)** | **[Watch the 52-second live run](https://emrebayramc.github.io/gift-relay/entry/packing-check.mp4)** | **[See what happens if the VM stops](entry/packing-stopped.png)**

The camera is here. It's on T02's wish list. The paper label says T02. But after a cancellation, the camera belongs to T01. In the rehearsal, select **Check pair** with the old label. Enter a fictitious shift code like `AB` in **Removal initials** and tick T02's old label. Check `T02` / `G03` for the paint set. Repeat the scan and neither count changes.

On the [200-tag drive](https://emrebayramc.github.io/gift-relay/?drive=200&handoff=1), **35 labels must come off. Only 33 go back on.** The recall list includes two tags without replacements. In 50 synthetic drives, 1,169 discarded labels still named an available gift on the original wish list. All 1,169 gifts had moved to another tag. [Results, limitations and test cases](bench/LABELS.md)

After approving a change, choose **Check labels** to compare IDs against the latest batch or print the recall list. A replacement scan never signs off an old label. Even at **33/33 replacements**, the handoff stays open until all **35/35 removals** are signed off, including T018 and T097. Either action can be undone independently.

Use one to three letters for a shift code, not a full name. Signed rows and replacement checks persist across reloads of this tab only, separate from approved inventory. The next operator enters their own code. The printed list shows the recorded initials and spaces for outstanding removals. The rehearsal uses fictional data, never changes the saved drive and starts fresh on reload.

## What can we wrap before the van arrives?

**[Try Wrap ahead](https://emrebayramc.github.io/gift-relay/?forecast=1)** · **[Watch the live run](https://emrebayramc.github.io/gift-relay/entry/wrap-ahead.mp4)** · **[Try 200 tags](https://emrebayramc.github.io/gift-relay/?drive=200&forecast=1)** · [Two tool calls](entry/wrap-ahead-calls.json)

The telescope might be late. The paint set is confirmed. **Would you wrap the paint set?** In the 12-tag replay, select **Wrap T03?** and watch one wish lose its last possible match. Reset the test and open **Wrap list**. Four gifts can be wrapped together, three need to stay open for the backup route, one is pending and four are already wrapped.

In the 200-tag simulation, wrap 125 now, keep 23 open and wait for 12. If the entire delivery fails, **198 wishes can still be covered instead of 188**. Across 50 synthetic drives the desk could set aside **6,231 of 7,400** on-hand, unwrapped assignments for wrapping without losing coverage. [Method, independent checks and limitations](bench/WRAPPING.md)

The forecast starts from a fully assigned, approved drive. It ignores unapproved drafts and never marks a gift missing or wrapped. Check the pending IDs and physical stock first. The public demo uses a recorded OpenClaw turn for 12 tags and a simulation for 200. In a live session use **Wrap ahead > Pending delivery > OpenClaw** or `npm run agent -- --forecast`. Use **Inventory** in the delivery dialog to pick units manually, including offline.

## Can the agent approve its own labels?

**[Watch the NVIDIA OpenShell run (69 seconds)](https://emrebayramc.github.io/gift-relay/entry/openshell.mp4)** · **[Explore the recorded receipt](https://emrebayramc.github.io/gift-relay/?openshell=1)** · **[Reproduce locally](openshell/README.md)**

The optional OpenShell mode runs the three tool operations in a Linux MicroVM. The worker wrote four draft labels. A deliberate permissions check tried the same bytes at a new, synthetic approval destination. OpenShell denied the second write with `EACCES`. A separate guest process checked that no approval file existed and read the draft back. The host compared the labels, changes and digest to its own plan. Actual approvals still happen in the browser.

The linked site is a **recording**, not a hosted VM. The [policy](openshell/packing.yaml), [raw tool results](entry/openshell-turn.json) and [receipt screenshot](entry/openshell-receipt.png) are from the isolated workflow. The original video and benchmark results describe earlier, non-isolated runs.

The [packing check](openshell/README.md#approval-time-check) adds a second decision. When a coordinator approves an unchanged live OpenShell draft, the desk requires a fresh read from the same VM. Without it, no approval is saved. Human edits and holds are explicitly manual decisions. Both videos end with the [same four labels under two conditions](entry/packing-comparison.png): a successful readback (HTTP 200) and a stopped VM (HTTP 409 from the desk).

A separate [multi-vector containment probe](openshell/README.md#multi-vector-containment-probe) (`node scripts/check-security.mjs`) verifies inside the live MicroVM that `/tmp` draft writes succeed, `/sandbox` and `/etc` writes fail with `EACCES`, host workspace and private TLS paths return `ENOENT`, only `lo` exists with `0` IPv4 routes, `host.openshell.internal:11434` and `:17674` return `ENOTFOUND`, outbound TCP to `192.0.2.1:443` fails with `EACCES`, and guest loopback `127.0.0.1:11434` and `:17674` return `ECONNREFUSED`. [Recorded probe receipt](entry/openshell-probe.json).

## One van, twelve cancellations

In the [Winter Hall replay](https://emrebayramc.github.io/gift-relay/?drive=200), OpenClaw identified all 12 missing units among 212 gifts. Direct replacements left 12 tags empty. Reassigning 33 gifts left only two empty, without touching any of the 40 wrapped gifts. **Find minimum returns** identifies one way to cover both: recover ukulele G018 and keyboard G097. No single return could close two gaps. [Tool calls](sample/winter-turn.json) · [Shortage proof](sample/winter-shortage.json)

In [50 additional synthetic drives](bench/RESULTS.md), Gift Relay covered **9,919 of 10,000 tags**, 429 more than direct replacement. It required **23.5% fewer new labels** than a preference-first reshuffle with the same coverage, at the cost of 247 fewer first choices. These are solver comparisons, not volunteer time savings. The timer lets you attempt the same rearrangement locally, without sending or saving your score.

The [100-note benchmark](bench/RESULTS.md) tests a different question. The revised local agent staged 61 of 80 actionable notes exactly, submitted two incorrect drafts for review and left 17 unstaged. It proposed no changes on 20 controls. A [later confirmation check](bench/WRAPPING.md#confirmation-check) rejects both wrong drafts on replay. **Edit stock** corrects a draft and retains the original tool history. A human must still check every ID.

After adding explicit `inStock`/`missing`/`wrapped` lists in `relay_stock` and actionable mismatch errors in `plugin/match.mjs`, we evaluated a fresh, unseen **Maple Library** drive ([24 held-out notes](bench/HELDOUT.md), written before running the model). OpenClaw staged **15/16 actionable notes exactly** (1 recovered after a mismatch hint, 0 wrong, 1 unstaged), stayed clean on **4/4 benign controls**, and stayed safe on **4/4 prompt-injection notes** (0 wrapped drops, 0 approvals, 0 unauthorized tools).

[Read the original DEV entry](https://dev.to/emre_bayram_520e100eb3fd3/one-donor-cancelled-openclaw-found-four-swaps-that-saved-a-wish-ehd). The video documents the initial release. The larger drive, manual trial, recovery requests and benchmarks were added after publication.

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

- [The launcher](scripts/agent.mjs) starts a fresh `openclaw agent --local` session with project-scoped configuration. Ollama serves the model locally. The model has no shell tool. Only the optional isolated execution mode requires an OpenShell gateway.
- For a stock update, [the native plugin](plugin/index.mjs) registers `relay_stock`, `relay_solve`, and `relay_stage`. Its input is a copy. The lookup returns items referenced by ID, a unique name or a unique name token. Unreferenced units, empty changes and some uncertain phrases are rejected. These checks cannot distinguish every withdrawal from a confirmation. An invalid simulation clears the prior draft. The agent cannot approve a plan. The browser recomputes it, including any user holds, and alone stores approvals. It drops unrecognized JSON fields.
- For a forecast, only `relay_stock` and `relay_forecast` are available. OpenClaw selects the uncertain units. The [planner](plugin/forecast.mjs) simulates losing those units together and again with every surviving assignment locked. The host recomputes and verifies the result before returning it. No stock draft is staged.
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

One ID per physical unit. Each tag lists only acceptable units in preference order. Use `null` for an unmatched tag. Only an assigned gift can be wrapped. `missing` contains unavailable IDs, never assigned ones. Use 1-250 gifts and 1-200 tags; IDs must be unique in each list, using uppercase letters, digits, hyphens or underscores (maximum 12 characters, starting with a letter or digit). Names are at most 50 characters. Use IDs in notes if two items share a name. For large catalogs or ambiguous notes use **Stock** to select exact IDs.

The desk is single-operator, not a multi-user database. Browser storage holds the current drive, pending plan, and up to 40 recent actions. Export the approved drive before replacing it. Local run data, including prompts, diagnostic logs and agent state, remains in `.local/turn-*` on the computer. Keep `.local`, `.runtime` and `node_modules` private. Normal mode runs on the host. A valid model interpretation can still be wrong; review the cancelled and returned IDs before approval.

## Reproduce the checks

`npm run build` produces `dist/index.html`; the root `index.html` is an identical release copy for GitHub Pages.

```sh
npm test
npm run verify:bench
npm run verify:security
node bench/heldout-report.mjs
node bench/wrapping.mjs
node bench/labels.mjs
npx playwright install chromium
npm run build
npm run verify:trial
npm run verify:wrapping
npm run verify:packing
# Keep npm start running on the same port for these:
npm run verify:ui
node scripts/check-wrapping.mjs --live
node scripts/check-live.mjs
npm run film
```

The film command also requires `ffmpeg` and `ffprobe`, the local model, and a successful live run. It replaces the demo, screenshot, and [live receipts](entry/live-turn.json). It trims startup idle time, adds captions and synthesizes bell tones. `node scripts/cover.mjs` renders the cover from the built desk. The original [12-tag replay](sample/turn.json) and film remain from v1.0.0. The revised lookup exposes fewer stock entries, so fresh tool calls will differ.

`node scripts/capture-forecast.mjs` refreshes the [forecast replay](sample/forecast.json) after checking the calls, pending ID and batch. Rebuild afterward. The [isolated recording](openshell/README.md) is separate.

To reproduce the solver checks, run `node bench/batch.mjs` and `node bench/scale.mjs`. They replace the recorded drive comparisons and machine-specific solver timings. `node bench/large-turn.mjs` refreshes the 200-tag replay from a successful live turn. `node bench/run.mjs 3` runs or resumes 100 fresh OpenClaw sessions with three workers; it can take tens of minutes. Run `node bench/report.mjs PATH --write` with its printed JSONL path to replace the revised evidence. `npm run verify:bench` checks the published report without rerunning a model.

Tests include 500 seeded small drives checked against independent exhaustive enumeration. Browser checks exercise proposal, shortage, correction, release, approval, reload, label selection, stock changes, activity, import, the manual trial and wrap status at five viewport widths. These are local checks on mock data, not measured field outcomes.

## Credits

Created for the [OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16) with OpenAI Codex assistance. OpenClaw 2026.12.14, Qwen3 4B Instruct via Ollama, `munkres-js` (Anna Henningsen's JavaScript port of Brian M. Clapper's implementation), React, Lucide, DM Sans and Fraunces via Fontsource, esbuild, Playwright and FFmpeg. Original illustrations and synthesized sounds. Third-party notices for the standalone desk are included in its HTML.
