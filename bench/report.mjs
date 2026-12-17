import { readFileSync, writeFileSync } from 'node:fs';
import { summarize } from './score.mjs';

const target = 'bench/turns.jsonl';
const path = process.argv[2] ?? target;
const rows = readFileSync(path,'utf8').trim().split('\n').map(JSON.parse);
const { results, changes, controls, categories } = summarize(rows);
const details = rows[0];
const stamp = `Model: \`${details.model}\` via local Ollama. OpenClaw 2026.12.14. Workload fingerprint: \`${details.version}\`.`;
const table = (heads, lines) =>
  [heads, heads.map(() => '---'), ...lines].map(line => `| ${line.join(' | ')} |`).join('\n');
const display = delta => [...delta.lost.map(id => `-${id}`), ...delta.back.map(id => `+${id}`)].join(', ') || 'No change';
const report = `# 100 coordinator notes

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
No additional attempts after a turn ended. Internal retries are visible in the [per-turn tool log](turns.jsonl).
The agent saw the note and a copy of the inventory, not the expected answer. All cases use the Holly House catalog;
some begin with two items missing, so a return requires choosing the right one. No names or personal data.
The cases were written for this project, not sampled from users or independently held out.

Exact means both ID sets agree, ignoring order. "Wrong" means a nonempty change that disagrees with the expected sets.
"Empty" includes no-op proposals even when a note needed an update. "Recovered" is part of "Exact", not an additional win.
This measures the launcher through staging, not the later browser review. Timings include process startup and queueing.

${table(['Group','Notes','Exact changes','Wrong','Empty','No stage','Run failed','Recovered'],
  categories.map(g=>[g.group,g.total,g.exact,g.wrong,g.missed+g.empty,g.unstaged,g.failed,g.recovered]))}

## Every input and outcome

Minus means cancelled; plus means restored. No score is inferred from the model's prose.

${table(['Case','Note','Expected','Staged','Outcome'], results.map(r=>[
    r.id,r.note,display(r.expected),r.row.delta ? display(r.row.delta) : '-',r.recovered ? 'exact after rejection' : r.outcome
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
