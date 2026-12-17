import { writeFileSync } from 'node:fs';
import { deepStrictEqual, equal } from 'node:assert';
import { example, model, runAgent } from './agent.mjs';
import sample from '../sample/holly-house.json' with { type: 'json' };

// Replay contains tool I/O for the synthetic sample only, never a user session.
const { delta, events, result } = await runAgent(sample, example, console.log);
deepStrictEqual(delta, { lost: ['G01'], back: [] });
deepStrictEqual(events.filter(e => !e.result.error).map(e => e.name), ['relay_stock', 'relay_solve', 'relay_stage']);
equal(events.at(-1).result.staged, true);
equal(result.matched, sample.tags.length);
equal(result.changes.length, 4);
const capture = { note: example, model, delta, events };
writeFileSync(new URL('../sample/turn.json', import.meta.url), JSON.stringify(capture, null, 2) + '\n');
