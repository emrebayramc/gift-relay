# How many gifts can we wrap now?

The risky delivery has not been cancelled. Volunteers can wait, wrap everything already on the tables, or leave just enough assignments open to recover if the delivery fails.

[Try the telescope](https://emrebayramc.github.io/gift-relay/?forecast=1) | [Try the van](https://emrebayramc.github.io/gift-relay/?drive=200&forecast=1) | [Watch the live forecast](https://emrebayramc.github.io/gift-relay/entry/wrap-ahead.mp4)

## Comparison

| Synthetic drive | Already wrapped | Pending tags | Wrap now | Keep open | Matches if late | Matches if all on hand wrapped |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Holly House | 4 | 1 | 4 | 3 | 12 / 12 | 11 / 12 |
| Winter Hall | 40 | 12 | 125 | 23 | 198 / 200 | 188 / 200 |
| 50 other drives | 2,000 | 600 | 6,231 | 1,169 | 9,919 / 10,000 | 9,490 / 10,000 |

The last row uses the same [50 drives](drives.jsonl) as the [earlier comparison](RESULTS.md), seeds 1 through 50. Each starts with 200 tags and 212 units. Treat the 12 assigned gifts on the van as uncertain. This leaves 148 unwrapped assignments on hand per drive. Unassigned spares remain available for substitutions under both strategies.

Of 7,400 such assignments, **6,231 (84.2%)** could be wrapped before the van arrived. For each drive we locked the entire suggested batch, removed the van and solved again. This preserved the best achievable coverage on every drive, 429 more matches in total than locking every surviving assignment. These are solver results on synthetic wish lists, not volunteer hours, model accuracy or actual deliveries.

## Why the batch is maximal

1. Start with a fully assigned drive. Keep all previously wrapped gifts fixed. Assume every unit in the selected delivery is lost.
2. [Find a matching](../plugin/match.mjs) that maximizes coverage, then keeps as many assignments unchanged as possible. Pending assignments must change, so every additional unchanged assignment is an on-hand gift we could wrap.
3. [Take all those unchanged assignments together](../plugin/forecast.mjs). The matching itself proves that locking them still permits the same coverage. A larger feasible batch would leave more assignments unchanged, contradicting step 2.

There can be multiple equally large batches. Do not mix gifts from different batches. The calculation covers **one specified delivery failing in full**, not every possible combination of late deliveries. A different failure scenario, assignment, or inventory requires a fresh forecast. Unapproved changes and draft holds do not count as approved stock.

`npm test` checks [every wrapping subset and legal assignment on 150 small generated drives](../tests/forecast.test.mjs) against the planner. `node bench/wrapping.mjs` verifies the [recorded totals](wrapping.json) and replays the confirmation check below. Neither command calls a model.

## Confirmation check

The two wrong drafts in the [previous 100-note run](revised.jsonl) withdrew gifts the coordinator explicitly confirmed. The [new check](../plugin/evidence.mjs) looks for clear confirmation phrases in clauses referring to one gift. It rejects an attempted withdrawal or a forecast that treats that gift as pending.

Replaying all 63 recorded proposals through the new check accepted all 61 originally correct drafts and rejected both incorrect ones. Those failures informed this change. This is a regression check, not a new 100-note score.

I also reran just those two notes with local OpenClaw and `qwen3:4b-instruct`:

| Note | Fresh observation |
| --- | --- |
| G01 is cancelled, G03 is still coming. | The agent staged only G01, correctly. No retry was needed. |
| The kite is on the way. The paint set is not available. | The agent tried to withdraw both. The plugin rejected G05 (kite), then rejected staging. No draft was produced; a coordinator still needs to remove G03. |

To try the same notes with Ollama running:

```sh
npm run agent -- "G01 is cancelled, G03 is still coming."
npm run agent -- "The kite is on the way. The paint set is not available."
```

Fresh calls can differ. Multiple references, negation and corrections can still confuse the model or the phrase check. Verify the IDs against the original note before approving a change or wrapping anything.
