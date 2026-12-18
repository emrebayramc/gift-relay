import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { model, runAgent } from '../scripts/agent.mjs';
import { heldoutNotes, mapleInventory } from './heldout.mjs';
import { plan } from '../plugin/match.mjs';

const jobs = Number(process.argv[2] ?? 2);
if (![1, 2, 3].includes(jobs)) throw Error('Set concurrency to 1, 2 or 3.');
const fingerprint = createHash('sha256');
for (const path of ['scripts/agent.mjs', 'plugin/index.mjs', 'plugin/actions.mjs', 'plugin/match.mjs', 'plugin/evidence.mjs', 'bench/heldout.mjs', 'bench/run-heldout.mjs']) {
  fingerprint.update(readFileSync(path));
}
const version = fingerprint.digest('hex').slice(0, 16);
mkdirSync('.local', { recursive: true });
const out = `.local/heldout-${version}.jsonl`;
const done = existsSync(out) ? readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
const queue = heldoutNotes.filter(n => !done.some(r => r.id === n.id));
console.log(out, 'remaining:', queue.length);

async function worker() {
  while (queue.length) {
    const item = queue.shift();
    const calls = [];
    const start = performance.now();
    const row = { id: item.id, group: item.group, model, version, jobs, calls };
    try {
      const turn = await runAgent(mapleInventory(item.missing), item.note, ({ name, params, result }) => {
        calls.push({ name, params, error: result.error, matched: result.matched, staged: result.staged });
      });
      row.delta = turn.delta;
      row.matched = turn.result.matched;
    } catch (e) {
      if (!['NOT_STAGED', 'TURN_FAILED'].includes(e.code)) throw e;
      row.failure = e.code;
    }
    row.ms = Math.round(performance.now() - start);
    appendFileSync(out, JSON.stringify(row) + '\n');
    done.push(row);
    console.log(done.length, item.id, row.ms, row.delta ?? row.failure, calls.length);
  }
}
await Promise.all(Array.from({ length: jobs }, worker));

// Copy complete run to bench/heldout.jsonl when requested with --save
if (process.argv.includes('--save') && done.length === heldoutNotes.length) {
  const ordered = heldoutNotes.map(n => done.find(r => r.id === n.id));
  for (const [i, item] of heldoutNotes.entries()) {
    if (ordered[i].delta) {
      const check = plan(mapleInventory(item.missing), ordered[i].delta);
      if (check.matched !== ordered[i].matched) throw Error(`Match mismatch on ${item.id}`);
    }
  }
  writeFileSync('bench/heldout.jsonl', ordered.map(r => JSON.stringify(r)).join('\n') + '\n');
  console.log('Saved bench/heldout.jsonl');
}
