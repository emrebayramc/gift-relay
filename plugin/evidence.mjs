// A stock change needs a literal ID or unambiguous catalog reference.
// Polarity and intent still belong to the agent and the human reviewer.
const words = s => s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}_-]+/gu) ?? [];

export function references(gifts, note) {
  const terms = words(note);
  const tokens = new Set(terms);
  const phrase = ` ${terms.join(' ')} `;
  const names = gifts.map(g => words(g.name));
  const counts = new Map();
  const products = new Map();
  for (const parts of names) {
    const name = parts.join(' ');
    products.set(name,(products.get(name) || 0) + 1);
    for (const token of new Set(parts)) counts.set(token,(counts.get(token) || 0) + 1);
  }
  const result = [];
  for (const [i,g] of gifts.entries()) {
    if (tokens.has(g.id.toLowerCase())) {
      result.push(g.id);
      continue;
    }
    const parts = names[i];
    if (!parts.length) continue;
    const whole = parts.join(' ');
    if (phrase.includes(` ${whole} `) && products.get(whole) === 1) {
      result.push(g.id);
    } else if (parts.length > 1 && parts.some(w => w.length >= 4 && counts.get(w) === 1 && tokens.has(w))) {
      result.push(g.id);
    }
  }
  return result;
}

export function checkEvidence(gifts, note, { lost, back }) {
  const allowed = new Set(references(gifts,note));
  if (!lost.length && !back.length) throw Error('No stock changes. Stop and ask for confirmation.');
  if (/\b(might|maybe|possibly|uncertain|unconfirmed|conflicting|hypothetical|rumour|if)\b/i.test(note)) {
    throw Error('This update may be conditional. Stop and ask the coordinator for a confirmed change.');
  }
  for (const id of [...lost,...back]) {
    if (!allowed.has(id)) throw Error(`${id} is not clearly identified in the note. Check the gift ID.`);
  }
}
