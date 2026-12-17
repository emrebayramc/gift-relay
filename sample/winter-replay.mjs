import turn from './winter-turn.json' with { type:'json' };
import shortage from './winter-shortage.json' with { type:'json' };

const solved = turn.events.findLast(e=>e.name === 'relay_solve' && !e.result.error);
export default {
  ...turn,
  events:turn.events.map(e=>e === solved ? {...e,result:{...e.result,shortage}} : e)
};
