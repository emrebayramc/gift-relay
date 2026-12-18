import { plan, validate } from './match.mjs';

// Every unchanged assignment can be locked simultaneously: the solution
// itself witnesses feasibility. Conversely, any larger batch preserving
// coverage would beat plan() on its second objective (fewest changes).
export function forecast(input, pending, locked = []) {
  const drive = validate(input);
  if (!Array.isArray(pending) || !pending.length) throw Error('Choose a pending delivery.');
  if (drive.tags.some(t => !t.assigned)) throw Error('Match the open tags before planning a wrap batch.');
  const risk = new Set(pending);
  const fixed = new Set(locked);
  const result = plan(drive,{lost:pending,hold:locked});
  const stable = [], flexible = [], waiting = [], wrapped = [];
  for (const [i,t] of drive.tags.entries()) {
    if (t.wrapped) wrapped.push(t.id);
    else if (risk.has(t.assigned)) waiting.push(t.id);
    else if (result.drive.tags[i].assigned === t.assigned) stable.push(t.id);
    else flexible.push(t.id);
  }
  const allFixed = drive.tags.filter(t=>!t.wrapped && !risk.has(t.assigned)).map(t=>t.id);
  const direct = plan(drive,{lost:pending,hold:allFixed});
  return {
    pending:[...pending], locked:[...fixed], stable, flexible, waiting, wrapped,
    ifLate:result.matched, ifAllWrapped:direct.matched, total:drive.tags.length,
    changes:result.changes, gaps:result.drive.tags.filter(t=>!t.assigned).map(t=>t.id)
  };
}

export function wrapSummary(input,pending) {
  const f = forecast(input,pending);
  return { pending:f.pending, wrapNow:f.stable, keepOpen:f.flexible, waiting:f.waiting,
    ifLate:f.ifLate, ifAllWrapped:f.ifAllWrapped, total:f.total };
}
