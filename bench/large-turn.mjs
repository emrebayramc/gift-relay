import assert from 'node:assert/strict';
import { storeTurn } from './store-turn.mjs';
import { runAgent, model } from '../scripts/agent.mjs';
import { winterHall } from '../sample/winter-hall.mjs';

const { drive, note, delta } = winterHall();
const start = performance.now();
const turn = await runAgent(drive,note, e=>console.log(e.name, e.params, e.result.error ?? 'ok'));
const elapsedMs = Math.round(performance.now()-start);
assert.deepEqual([...turn.delta.lost].sort(),delta.lost);
assert.deepEqual(turn.delta.back,[]);
assert.equal(turn.events.at(-1).result.staged,true);
assert.equal(turn.result.matched,198);
console.log('Matched',turn.result.matched,'in',elapsedMs,'ms');
storeTurn({note,model,elapsedMs,delta:turn.delta,events:turn.events});
