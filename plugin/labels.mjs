// An uncovered tag has a label to remove even when it has none to print.
export function labelBatch(changes) {
  const remove = [], labels = [];
  for (const {tag,from,to} of changes) {
    if (from) remove.push({tag,unit:from});
    if (to) labels.push({tag,unit:to});
  }
  return {remove,labels};
}

export function compareLabel(drive, changes, checked, tag, unit) {
  const row = changes.find(c=>c.tag===tag);
  const owner = drive.tags.find(t=>t.assigned===unit);
  if (!row) return {kind:'outside',message:`${tag} is not in this batch.`};
  const expected = row.to ? `${tag} needs ${row.to}.` : `${tag} has no replacement.`;
  if (row.from===unit) {
    const route = owner ? `${unit} now belongs to ${owner.id}.` :
      drive.missing.includes(unit) ? `${unit} is missing.` : `${unit} is spare.`;
    return {kind:'retired',message:`${route} ${expected}`};
  }
  if (unit!==row.to) return {kind:'wrong',message:expected};
  if (checked.includes(tag)) return {kind:'repeat',message:`${tag} was already checked. Count unchanged.`};
  return {kind:'match',message:`${tag} and ${unit} match the replacement list.`};
}
