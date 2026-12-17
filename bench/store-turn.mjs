import { writeFileSync } from 'node:fs';

// Keep the potentially large shortage witness separate from the short trace.
export function storeTurn({events,...metadata}) {
  const solve = events.findLast(e => e.name === 'relay_solve' && e.result.shortage);
  if (!solve) throw Error('Expected an observed stock shortage.');
  const {shortage,...rest} = solve.result;
  const calls = events.map(e => e === solve ? {...e,result:rest} : e);
  writeFileSync('sample/winter-turn.json',JSON.stringify({...metadata,events:calls},null,2)+'\n');
  writeFileSync('sample/winter-shortage.json',JSON.stringify(shortage,null,2)+'\n');
}
