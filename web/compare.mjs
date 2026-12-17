import { plan } from '../plugin/match.mjs';

export function metrics(before, after) {
  let matches = 0, first = 0, reprints = 0, displaced = 0;
  for (const [index, t] of after.tags.entries()) {
    const original = before.tags[index];
    if (original.id !== t.id || (original.wrapped && original.assigned !== t.assigned)) {
      throw Error('The comparison changed a protected tag.');
    }
    if (t.assigned) {
      matches++;
      if (t.assigned === t.wishes[0]) first++;
      if (t.assigned !== original.assigned) reprints++;
    }
    if (original.assigned && original.assigned !== t.assigned) displaced++;
  }
  return { matches, first, reprints, displaced };
}

// All strategies use the same units, acceptable choices and hard locks.
// Freeze every surviving allocation for direct substitutes. Clear all
// movable assignments to remove the cost of disruption for rank-only.
export function compare(drive, delta, hold = [], proposed = plan(drive, { ...delta, hold })) {
  const surviving = drive.tags.filter(t => !t.wrapped && t.assigned && !delta.lost.includes(t.assigned));
  const direct = plan(drive, { ...delta, hold: surviving.map(t => t.id) });
  const cleared = drive.tags.map(t => t.wrapped || hold.includes(t.id) ? t : { ...t, assigned: null });
  const ranked = plan({ ...drive, tags: cleared }, { ...delta, hold });
  return {
    direct: metrics(drive, direct.drive),
    ranked: metrics(drive, ranked.drive),
    relay: metrics(drive, proposed.drive)
  };
}
