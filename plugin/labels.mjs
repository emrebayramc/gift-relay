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
  if (!row) return {kind:'outside',message:`${tag} is not in this batch.`};
  const name=id=>{
    const gift=drive.gifts.find(g=>g.id===id);
    return gift ? `${gift.name} (${id})` : id;
  };
  const owner=row.from && drive.tags.find(t=>t.assigned===row.from);
  const route=owner ? `${name(row.from)} goes to ${owner.id}.` :
    drive.missing.includes(row.from) ? `${name(row.from)} is missing.` : `${name(row.from)} is spare.`;
  const expected=row.to ? `${tag} needs ${name(row.to)}.` : `${tag} has no replacement.`;
  if (row.from && row.from===unit) return {kind:'retired',message:`${route} ${expected}`};
  if (!row.to || unit!==row.to) return {kind:'wrong',message:expected};
  if (checked.includes(tag)) return {kind:'repeat',message:`${name(unit)} already checked for ${tag}. Count unchanged.`};
  return {kind:'match',message:`Pack for ${tag}: ${name(unit)}.${owner ? ` ${route}` : ''}`};
}
