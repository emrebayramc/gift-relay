import munkres from 'munkres-js';

// Counterfactual only. Allow the missing units back at a cost greater than
// every possible move together. A gap costs more than every possible return.
export function rescue(proposal, hold = []) {
  const { drive, matched } = proposal;
  if (!proposal.shortage) return { back:[], possible:matched };
  const fixed = new Set(drive.tags.filter(t => t.wrapped || hold.includes(t.id)).map(t => t.assigned));
  const open = drive.tags.filter(t => !t.wrapped && !hold.includes(t.id));
  const units = drive.gifts.map(g => g.id).filter(id => !fixed.has(id));
  const missing = new Set(drive.missing);
  const restore = open.length + 1, gap = restore ** 2;
  const matrix = open.map(tag => {
    const choices = new Set(tag.wishes);
    return units.map(id => !choices.has(id) ? gap * 2 :
      (missing.has(id) ? restore : 0) + Number(tag.assigned !== id))
      .concat(Array(open.length).fill(gap));
  });
  const back = [];
  let possible = fixed.size;
  for (const [,j] of munkres(matrix)) {
    if (j >= units.length) continue;
    possible++;
    if (missing.has(units[j])) back.push(units[j]);
  }
  return {back:back.sort(), possible};
}
