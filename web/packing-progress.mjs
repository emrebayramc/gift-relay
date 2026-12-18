export const validInitials=value=>typeof value==='string' && /^\p{L}{1,3}$/u.test(value);

// Version 1 stored only checked tag IDs. Those never imply a physical removal.
export function restoreProgress(saved,at,{remove,labels}) {
  const checked=[], removed={};
  if (!saved || saved.at!==at) return {checked,removed};
  for (const {tag} of labels) {
    if (Array.isArray(saved.checked) && saved.checked.includes(tag)) checked.push(tag);
  }
  for (const {tag} of remove) {
    const initials=saved.removed?.[tag];
    if (validInitials(initials)) removed[tag]=initials;
  }
  return {checked,removed};
}

export function packingStatus({remove,labels},{removed,checked}) {
  const left=remove.length-Object.keys(removed).length;
  const unchecked=labels.length-checked.length;
  if (!left && !unchecked) return 'Label handoff complete.';
  if (!unchecked) return `${left} old ${left===1?'label still needs':'labels still need'} removal sign-off.`;
  if (!left) return `${unchecked} ${unchecked===1?'replacement still needs':'replacements still need'} checking.`;
  return '';
}
