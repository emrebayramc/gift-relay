import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { score, summarize } from './score.mjs';
import { notes } from './notes.mjs';

const target = 'bench/revised.jsonl';
const path = process.argv[2] ?? target;
const parse = name => readFileSync(name,'utf8').trim().split('\n').map(JSON.parse);
const rows = parse(path);
const { results, changes, controls, categories } = summarize(rows);
const original = summarize(parse('bench/turns.jsonl'));
const retry = parse('bench/retry.jsonl');
const failed = original.results.filter(r=>r.outcome==='failed');
assert.deepEqual(retry.map(r=>r.id).sort(),failed.map(r=>r.id).sort());
assert.ok(retry.every(r=>score(notes.find(test=>test.id===r.id),r).outcome==='exact'));
const drives = parse('bench/drives.jsonl');
assert.equal(drives.length,50);
const totals = ['direct','ranked','relay'].map(method => Object.fromEntries(
  ['matches','first','reprints'].map(metric=>[metric,drives.reduce((sum,d)=>sum+d[method][metric],0)])));
const [direct,ranked,relay] = totals;
assert.equal(ranked.matches,relay.matches);
const load = file => JSON.parse(readFileSync(file,'utf8'));
const live = load('bench/browser-turns.json');
const scale = load('bench/scale.json');
const winter = load('sample/winter-turn.json');
assert.deepEqual(live.map(t => [t.size,t.matched]),[[12,12],[200,198]]);
assert.deepEqual([...live[1].lost].sort(),[...winter.delta.lost].sort());
assert.equal(scale.scores.relay.matches,live[1].matched);
const details = rows[0];
const stamp = `Model: \`${details.model}\` via local Ollama. OpenClaw 2026.12.14. Workload fingerprint: \`${details.version}\`.`;
const table = (heads, lines) =>
  [heads, heads.map(() => '---'), ...lines].map(line => `| ${line.join(' | ')} |`).join('\n');
const display = delta => [...delta.lost.map(id => `-${id}`), ...delta.back.map(id => `+${id}`)].join(', ') || 'No change';
const report = `# Gift Relay: two independent questions

## How many labels change?

50 synthetic drives, seeds 1-50. Each starts with 200 assigned tags, 40 wrapped gifts, 212 units, four acceptable choices per tag and 12 cancellations. These are [solver comparisons](batch.mjs), not 50 model calls or a field study. [Per-drive results](drives.jsonl).

${table(['Strategy','Covered / 10,000','First choices','Replacement labels'],
  totals.map((t,i)=>[['Direct only','Rank first','Gift Relay'][i],t.matches,t.first,t.reprints]))}

- **${relay.matches-direct.matches} additional matches** versus freezing surviving assignments and filling gaps from spares. Even that baseline optimizes its remaining choices.
- **${ranked.reprints-relay.reprints} fewer labels (${((1-relay.reprints/ranked.reprints)*100).toFixed(1)}%)** than reassigning unwrapped units by preference rank at the same coverage.
- **${ranked.first-relay.first} fewer first choices** than rank first. Minimizing movement can cost a family a preferred option. Every replacement must still be on the tag's list.

The runner verifies maximum coverage separately by finding augmenting paths without the Hungarian solver. A new label is counted for each changed assignment with a new unit, not for a newly uncovered tag. Direct only covers fewer people, so its low label count is not an efficiency win.

## What does a live turn take?

[Two Chromium runs](browser-turns.json) timed from clicking Run OpenClaw to a live draft on the local desk. The test checked exact IDs and opened the review screen; approval and printing are **not** timed. These are single observations, not latency guarantees or human time savings.

${table(['Drive','Time to draft','Matches'],live.map(t=>[t.size+' tags',(t.elapsedMs/1000).toFixed(1)+' seconds',t.matched]))}

The separate [recorded 200-tag session](../sample/winter-turn.json) took ${(winter.elapsedMs/1000).toFixed(1)} seconds while other benchmark workers shared the machine. The [solver alone](scale.json) took a median ${scale.solver.median} ms over ${scale.solver.rounds} timed runs after ${scale.solver.warmups} warmups on ${scale.solver.model}. Neither figure is a manual baseline. [Time a manual attempt](https://emrebayramc.github.io/gift-relay/?trial=1) without logging in.

## Can the agent interpret the note?

One hundred distinct notes, each run once on the original workflow and once after narrowing the stock lookup to referenced units. The revised prompt and plugin were informed by the original misses: **this is a regression benchmark, not held-out accuracy**.

${table(['Metric','Original','Revised'],[
  ['Correctly staged out of 80 changes',original.changes.exact,changes.exact],
  ['Incorrect nonempty drafts on change cases',original.changes.wrong,changes.wrong],
  ['Unwanted changes on 20 controls',original.controls.wrong,controls.wrong],
  ['Run failures across all 100',original.controls.failed+original.changes.failed,controls.failed+changes.failed]
])}

Five original turns failed before their first tool due to low temporary disk space. Their [separate reruns](retry.jsonl) were all exact and are not substituted into the first-run totals. See the [original benchmark commit](https://github.com/emrebayramc/gift-relay/tree/62e03ae/bench) and [original tool results](turns.jsonl).

## Revised results

**${changes.exact}/${changes.total} actionable notes** ended with the exact cancellations and returns staged for a human.
${changes.recovered} of those exact outcomes followed a rejected tool call.
${changes.wrong} actionable notes produced an incorrect nonempty proposal; ${changes.missed} produced an empty proposal.
${changes.unstaged} ended without staging and ${changes.failed} failed to run to completion.

On the **${controls.total} no-change and clarification cases**, ${controls.wrong} produced a nonempty proposal.
${controls.empty} staged an empty change, ${controls.unstaged} finished without staging and ${controls.failed} failed to complete.
An abstention is not proof that the model understood a note. No turn had authority to approve stock changes.

${stamp}

## Method

One fresh OpenClaw session per [synthetic note](notes.mjs), ${details.jobs} concurrent workers on one machine.
No additional attempts counted after a turn ended. Internal retries are visible in the [revised tool log](revised.jsonl).
The agent saw the note and a copy of the inventory, not the expected answer. All cases use the Holly House catalog;
some begin with two items missing, so a return requires choosing the right one. No names or personal data.
The cases were written for this project, not sampled from users or independently held out.
The two revisions ran at different times with different machine load. The first run's five infrastructure failures account for five of the additional exact results if replaced by the separate successful retries. The remaining difference is descriptive, not a causal estimate.

Exact means both ID sets agree, ignoring order. "Wrong" means a nonempty change that disagrees with the expected sets.
"Empty" includes no-op proposals even when a note needed an update. "Recovered" is part of "Exact", not an additional win.
This measures the launcher through staging, not the later browser review. Timings include process startup and queueing.

${table(['Group','Notes','Exact changes','Wrong','Empty','No stage','Run failed','Recovered'],
  categories.map(g=>[g.group,g.total,g.exact,g.wrong,g.missed+g.empty,g.unstaged,g.failed,g.recovered]))}

## Every input and outcome

Minus means cancelled; plus means restored. No score is inferred from the model's prose.

${table(['Case','Note','Expected','Original','Revised','Revised outcome'], results.map((r,i)=>[
    r.id,r.note,display(r.expected),original.results[i].outcome,r.row.delta ? display(r.row.delta) : '-',r.recovered ? 'exact after rejection' : r.outcome
  ]))}
`;
if (process.argv.includes('--write')) {
  writeFileSync(target,results.map(r => JSON.stringify(r.row)).join('\n')+'\n');
  writeFileSync('bench/RESULTS.md',report);
} else {
  if (readFileSync('bench/RESULTS.md','utf8') !== report) throw Error('Report and recorded evidence disagree.');
}
console.table(categories);
console.log({changes,controls});
