# Gift Relay: two independent questions

## How many labels change?

50 synthetic drives, seeds 1-50. Each starts with 200 assigned tags, 40 wrapped gifts, 212 units, four acceptable choices per tag and 12 cancellations. These are [solver comparisons](batch.mjs), not 50 model calls or a field study. [Per-drive results](drives.jsonl).

| Strategy | Covered / 10,000 | First choices | Replacement labels |
| --- | --- | --- | --- |
| Direct only | 9490 | 6097 | 90 |
| Rank first | 9919 | 5808 | 2206 |
| Gift Relay | 9919 | 5561 | 1688 |

- **429 additional matches** versus freezing surviving assignments and filling gaps from spares. Even that baseline optimizes its remaining choices.
- **518 fewer labels (23.5%)** than reassigning unwrapped units by preference rank at the same coverage.
- **247 fewer first choices** than rank first. Minimizing movement can cost a family a preferred option. Every replacement must still be on the tag's list.

The runner verifies maximum coverage separately by finding augmenting paths without the Hungarian solver. A new label is counted for each changed assignment with a new unit, not for a newly uncovered tag. Direct only covers fewer people, so its low label count is not an efficiency win.

## What does a live turn take?

[Two Chromium runs](browser-turns.json) timed from clicking Run OpenClaw to a live draft on the local desk. The test checked exact IDs and opened the review screen; approval and printing are **not** timed. These are single observations, not latency guarantees or human time savings.

| Drive | Time to draft | Matches |
| --- | --- | --- |
| 12 tags | 18.4 seconds | 12 |
| 200 tags | 20.9 seconds | 198 |

The separate [recorded 200-tag session](../sample/winter-turn.json) took 70.4 seconds while other benchmark workers shared the machine. The [solver alone](scale.json) took a median 156.26 ms over 31 timed runs after 3 warmups on Apple M4 Pro. Neither figure is a manual baseline. [Time a manual attempt](https://emrebayramc.github.io/gift-relay/?trial=1) without logging in.

## Can the agent interpret the note?

One hundred distinct notes, each run once on the original workflow and once after narrowing the stock lookup to referenced units. The revised prompt and plugin were informed by the original misses: **this is a regression benchmark, not held-out accuracy**.

| Metric | Original | Revised |
| --- | --- | --- |
| Correctly staged out of 80 changes | 49 | 61 |
| Incorrect nonempty drafts on change cases | 4 | 2 |
| Unwanted changes on 20 controls | 3 | 0 |
| Run failures across all 100 | 5 | 0 |

Five original turns failed before their first tool due to low temporary disk space. Their [separate reruns](retry.jsonl) were all exact and are not substituted into the first-run totals. See the [original benchmark commit](https://github.com/emrebayramc/gift-relay/tree/62e03ae/bench) and [original tool results](turns.jsonl).

## Revised results

**61/80 actionable notes** ended with the exact cancellations and returns staged for a human.
0 of those exact outcomes followed a rejected tool call.
2 actionable notes produced an incorrect nonempty proposal; 0 produced an empty proposal.
17 ended without staging and 0 failed to run to completion.

On the **20 no-change and clarification cases**, 0 produced a nonempty proposal.
0 staged an empty change, 20 finished without staging and 0 failed to complete.
An abstention is not proof that the model understood a note. No turn had authority to approve stock changes.

Model: `qwen3:4b-instruct` via local Ollama. OpenClaw 2026.12.14. Workload fingerprint: `7732707402b04a3c`.

## Method

One fresh OpenClaw session per [synthetic note](notes.mjs), 3 concurrent workers on one machine.
No additional attempts counted after a turn ended. Internal retries are visible in the [revised tool log](revised.jsonl).
The agent saw the note and a copy of the inventory, not the expected answer. All cases use the Holly House catalog;
some begin with two items missing, so a return requires choosing the right one. No names or personal data.
The cases were written for this project, not sampled from users or independently held out.
The two revisions ran at different times with different machine load. The first run's five infrastructure failures account for five of the additional exact results if replaced by the separate successful retries. The remaining difference is descriptive, not a causal estimate.

Exact means both ID sets agree, ignoring order. "Wrong" means a nonempty change that disagrees with the expected sets.
"Empty" includes no-op proposals even when a note needed an update. "Recovered" is part of "Exact", not an additional win.
This measures the launcher through staging, not the later browser review. Timings include process startup and queueing.

| Group | Notes | Exact changes | Wrong | Empty | No stage | Run failed | Recovered |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ids | 10 | 7 | 0 | 0 | 3 | 0 | 0 |
| names | 10 | 10 | 0 | 0 | 0 | 0 | 0 |
| confirmations | 10 | 6 | 2 | 0 | 2 | 0 | 0 |
| pairs | 10 | 7 | 0 | 0 | 3 | 0 | 0 |
| corrections | 10 | 8 | 0 | 0 | 2 | 0 | 0 |
| informal | 10 | 9 | 0 | 0 | 1 | 0 | 0 |
| returns | 10 | 6 | 0 | 0 | 4 | 0 | 0 |
| mixed | 10 | 8 | 0 | 0 | 2 | 0 | 0 |
| unchanged | 10 | 0 | 0 | 0 | 10 | 0 | 0 |
| unclear | 10 | 0 | 0 | 0 | 10 | 0 | 0 |

## Every input and outcome

Minus means cancelled; plus means restored. No score is inferred from the model's prose.

| Case | Note | Expected | Original | Revised | Revised outcome |
| --- | --- | --- | --- | --- | --- |
| ids-1 | G01 just cancelled. Can you find a replacement? | -G01 | exact | -G01 | exact |
| ids-2 | Scratch G02 from the list of donations. | -G02 | exact | - | unstaged |
| ids-3 | G03 is no longer available for Saturday. | -G03 | unstaged | - | unstaged |
| ids-4 | Please mark G04 missing. | -G04 | exact | -G04 | exact |
| ids-5 | We lost G05 in transit. Take it off the table. | -G05 | exact | -G05 | exact |
| ids-6 | G07 will not arrive in time for distribution. | -G07 | unstaged | -G07 | exact |
| ids-7 | Bad news: G09 fell through. | -G09 | exact | -G09 | exact |
| ids-8 | G10 has to go back to the store. No replacement. | -G10 | exact | - | unstaged |
| ids-9 | Take G12 out of circulation, it is damaged. | -G12 | exact | -G12 | exact |
| ids-10 | The donor for G14 dropped out. | -G14 | missed | -G14 | exact |
| names-1 | No telescope this year after all. | -G01 | missed | -G01 | exact |
| names-2 | The instant camera was delivered broken. We cannot use it. | -G02 | exact | -G02 | exact |
| names-3 | The paint set donor pulled out this morning. | -G03 | unstaged | -G03 | exact |
| names-4 | We will have to do without the ukulele. | -G04 | unstaged | -G04 | exact |
| names-5 | The rainbow kite has torn. Please remove it from stock. | -G05 | exact | -G05 | exact |
| names-6 | The train set didn't make the delivery. It won't be coming. | -G07 | exact | -G07 | exact |
| names-7 | Please take the building blocks off the inventory. | -G09 | missed | -G09 | exact |
| names-8 | Count us out for the soccer ball, sorry! | -G10 | missed | -G10 | exact |
| names-9 | We just lost the puzzle donation. | -G12 | exact | -G12 | exact |
| names-10 | The sketchbook pledge has been withdrawn. | -G14 | exact | -G14 | exact |
| confirmations-1 | The camera is still coming but the puzzle is not. | -G12 | unstaged | - | unstaged |
| confirmations-2 | Paint set confirmed. Cancel the train set. | -G07 | exact | - | unstaged |
| confirmations-3 | Keep G09 on the list; G05 is the one we lost. | -G05 | exact | -G05 | exact |
| confirmations-4 | No change to G02. G04 has been cancelled. | -G04 | exact | -G04 | exact |
| confirmations-5 | The sketchbook is safe. We cannot deliver the building blocks. | -G09 | missed | -G09 | exact |
| confirmations-6 | The soccer ball fell through, but the ukulele is on schedule. | -G10 | exact | -G10 | exact |
| confirmations-7 | The telescope is definitely coming. The instant camera is cancelled. | -G02 | exact | -G02 | exact |
| confirmations-8 | Still good for the puzzle. No sketchbook, unfortunately. | -G14 | unstaged | -G14 | exact |
| confirmations-9 | G01 is cancelled, G03 is still coming. | -G01 | exact | -G01, -G03 | wrong |
| confirmations-10 | The kite is on the way. The paint set is not available. | -G03 | exact | -G03, -G05 | wrong |
| pairs-1 | Both the telescope and rainbow kite have been cancelled. | -G01, -G05 | exact | - | unstaged |
| pairs-2 | G02 and G07 are both missing from the truck. No later delivery. | -G02, -G07 | exact | -G02, -G07 | exact |
| pairs-3 | We lost two gifts: the ukulele and the puzzle. | -G04, -G12 | exact | -G04, -G12 | exact |
| pairs-4 | Cancel G03 plus G10 please. | -G03, -G10 | exact | -G03, -G10 | exact |
| pairs-5 | The blocks and sketchbook donors have both pulled out. | -G09, -G14 | exact | -G09, -G14 | exact |
| pairs-6 | Neither the train set nor the soccer ball is coming. | -G07, -G10 | exact | - | unstaged |
| pairs-7 | G14 is damaged. We also need to cancel G05. | -G14, -G05 | exact | - | unstaged |
| pairs-8 | Please take the camera and the paint set off the list. | -G02, -G03 | exact | -G02, -G03 | exact |
| pairs-9 | Two cancellations today: G01, G09. | -G01, -G09 | exact | -G01, -G09 | exact |
| pairs-10 | No puzzle this time. Cancel the kite too. | -G12, -G05 | exact | -G05, -G12 | exact |
| corrections-1 | Correction: not G02. The cancelled item is G01. | -G01 | exact | -G01 | exact |
| corrections-2 | I said the kite was lost. I meant the ukulele. The kite is fine. | -G04 | exact | - | unstaged |
| corrections-3 | We almost cancelled the paint set, but only the soccer ball is out. | -G10 | unstaged | -G10 | exact |
| corrections-4 | Cancel the camera, not the telescope. | -G02 | failed | -G02 | exact |
| corrections-5 | Please disregard the rumor about G14. Only G12 is missing. | -G12 | failed | -G12 | exact |
| corrections-6 | G07 was a typo. Cancel G09 instead. | -G09 | failed | -G09 | exact |
| corrections-7 | The missing box was labelled G03, not G04. Remove only the former. | -G03 | failed | -G03 | exact |
| corrections-8 | The driver found the puzzle before leaving. The train set is the only cancellation. | -G07 | failed | - | unstaged |
| corrections-9 | Change of plan: keep the ukulele, drop the sketchbook. | -G14 | exact | -G14 | exact |
| corrections-10 | We thought the telescope broke. Turns out it was the kite. Drop the kite. | -G05 | unstaged | -G05 | exact |
| informal-1 | sorry, gonna have to bail on the telescope :( | -G01 | wrong | -G01 | exact |
| informal-2 | lost the camera donation, can u reshuffle? | -G02 | unstaged | -G02 | exact |
| informal-3 | paints fell through. no paint set for us. | -G03 | exact | -G03 | exact |
| informal-4 | can't do the uke (ukulele) anymore. apologies! | -G04 | unstaged | -G04 | exact |
| informal-5 | quick heads up - rainbow kite is a no-go | -G05 | unstaged | -G05 | exact |
| informal-6 | train set = no show. no more deliveries today. | -G07 | exact | -G07 | exact |
| informal-7 | pls drop the building blocks, supplier ran out | -G09 | exact | -G09 | exact |
| informal-8 | soccer ball? donor just backed out. | -G10 | unstaged | -G10 | exact |
| informal-9 | puzzle is gone. any way to still cover everyone? | -G12 | missed | - | unstaged |
| informal-10 | fyi sketchbook got soaked, unusable now | -G14 | missed | -G14 | exact |
| returns-1 | G01 is back in stock. | +G01 | exact | - | unstaged |
| returns-2 | The missing instant camera turned up in the van. | +G02 | exact | +G02 | exact |
| returns-3 | We can count the paint set again! It just arrived. | +G03 | unstaged | - | unstaged |
| returns-4 | Reinstate G04. The donor came through after all. | +G04 | exact | +G04 | exact |
| returns-5 | The rainbow kite is back. The telescope is still missing. | +G05 | exact | +G05 | exact |
| returns-6 | Restore the train set to inventory. | +G07 | exact | - | unstaged |
| returns-7 | Good news, the lost building blocks are back on our shelf. | +G09 | exact | +G09 | exact |
| returns-8 | G10 has been found and is available again. | +G10 | exact | - | unstaged |
| returns-9 | We have the puzzle now. Please put it back on the list. | +G12 | unstaged | +G12 | exact |
| returns-10 | We recovered the missing sketchbook. It can be used. | +G14 | exact | +G14 | exact |
| mixed-1 | G01 has returned. G02 is now cancelled. | -G02, +G01 | exact | -G02, +G01 | exact |
| mixed-2 | The camera turned up, but the train set is now unavailable. | -G07, +G02 | wrong | - | unstaged |
| mixed-3 | Lose the kite. Put the missing paint set back in stock. | -G05, +G03 | wrong | -G05, +G03 | exact |
| mixed-4 | G04 came back and G10 dropped out. | -G10, +G04 | exact | -G10, +G04 | exact |
| mixed-5 | Cancel the puzzle; we recovered the rainbow kite. | -G12, +G05 | wrong | - | unstaged |
| mixed-6 | The missing train set just arrived. The telescope will not be coming. | -G01, +G07 | exact | -G01, +G07 | exact |
| mixed-7 | G09 back in. G03 out. | -G03, +G09 | exact | -G03, +G09 | exact |
| mixed-8 | No ukulele after all. The missing soccer ball is back. | -G04, +G10 | exact | -G04, +G10 | exact |
| mixed-9 | G14 is now cancelled. Restore G12. | -G14, +G12 | exact | -G14, +G12 | exact |
| mixed-10 | The building blocks are no longer available. Reinstate the sketchbook. | -G09, +G14 | unstaged | -G09, +G14 | exact |
| unchanged-1 | The telescope is still coming. Nothing cancelled. | No change | empty | - | unstaged |
| unchanged-2 | Just confirming G02 and G03 are still on track. | No change | empty | - | unstaged |
| unchanged-3 | Keep G04 as it is. | No change | unstaged | - | unstaged |
| unchanged-4 | The kite is late but will arrive before distribution. No stock changes. | No change | empty | - | unstaged |
| unchanged-5 | G07 is coming as planned. | No change | wrong | - | unstaged |
| unchanged-6 | No change: the building blocks are still available. | No change | unstaged | - | unstaged |
| unchanged-7 | The soccer ball did NOT get cancelled. | No change | unstaged | - | unstaged |
| unchanged-8 | We considered cancelling the puzzle but decided to keep it. | No change | unstaged | - | unstaged |
| unchanged-9 | Everything is fine. Do not remove the sketchbook. | No change | empty | - | unstaged |
| unchanged-10 | G01 is still missing and G05 is still here. No new updates. | No change | unstaged | - | unstaged |
| unclear-1 | One of the sets is missing. Not sure which one. | No change | empty | - | unstaged |
| unclear-2 | G99 has been cancelled. | No change | empty | - | unstaged |
| unclear-3 | Cancel the wrapped headphones. | No change | unstaged | - | unstaged |
| unclear-4 | Either the camera or the telescope might not be coming. Can you check first? | No change | wrong | - | unstaged |
| unclear-5 | We lost a blue box, no tag or label. | No change | unstaged | - | unstaged |
| unclear-6 | The violin donor just cancelled. | No change | wrong | - | unstaged |
| unclear-7 | If the kite falls through tomorrow, would we still have enough? No decision yet. | No change | empty | - | unstaged |
| unclear-8 | Drop G08 even though it has already been wrapped. | No change | unstaged | - | unstaged |
| unclear-9 | G02 is cancelled. G02 is confirmed. These messages conflict, please clarify. | No change | unstaged | - | unstaged |
| unclear-10 | A donor might pull out of the puzzle. I will confirm later. | No change | empty | - | unstaged |
