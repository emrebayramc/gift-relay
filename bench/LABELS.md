# Which labels must come off?

[Check a pair](https://emrebayramc.github.io/gift-relay/?handoff=1) | [See the 200-tag recall list](https://emrebayramc.github.io/gift-relay/?drive=200&handoff=1) | [Successful approval](../entry/packing-check.json) | [Stopped VM](../entry/packing-stopped.json)

| Holly House label | Check | Reason |
| --- | --- | --- |
| T02 / G02 | Remove | The camera is still in stock and on T02's list. It now goes to T01. |
| T02 / G03 | Correct | T02 gets the paint set. Count this pair once. |
| T02 / G03 again | Duplicate | The checked count stays at one. |

## What a reprint list misses

We replayed the same [50 synthetic 200-tag drives](drives.jsonl) used for the [solver comparison](RESULTS.md). Each initially has a label for every tag. For each drive we compared the original and new assignments by tag, independently of the change list. We then tested every superseded ID pair against the [checker](../plugin/labels.mjs), presented every new pair once and repeated it once.

| Observation | Count |
| --- | ---: |
| Prior labels to remove | 1,769 |
| Of those, still on hand and on the original wish list | 1,169 |
| Of those 1,169, reassigned to another tag | 1,169 |
| Missing stock | 600 |
| Replacements to print | 1,688 |
| Removals without replacements | 81 across 43 drives |

All 1,769 previous pairs were flagged as retired. The first pass accepted all 1,688 replacements. Repeating each returned a duplicate status. The numbers count controlled ID comparisons, **not** observed volunteer mistakes, recognition accuracy or measured time savings. A pair check cannot tell what is physically inside a parcel or prove that an old label was removed.

`node bench/labels.mjs` verifies [these totals](labels.json) without a model. `npm test` also checks a withdrawal with no reprint, a return without a previous label, an unrelated tag, an incorrect pair and inconsistent readbacks. `npm run build` then `npm run verify:packing` exercises both rehearsals, manual holds, sample approval, pair checking and tab reload in Chromium.

## What OpenShell changes

The stock tools operate in the VM. The application [requires a second read before saving an unchanged live approval](../openshell/README.md#approval-time-check). The success and stopped-VM examples used separate live OpenClaw runs with the same synthetic cancellation, not the same turn. The film shows success; the refusal has its own screenshot and record.

Another local test exposed a limitation: the note "Both the telescope and rainbow kite have been cancelled" reached stock lookup but did not stage a plan. With explicit G01 and G05 IDs a fresh run staged and rechecked one removal and zero replacements. The batch checker cannot fix a misinterpreted update. Review every ID.
