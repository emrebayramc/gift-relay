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

// Only veto explicit, single-unit confirmations. Do not infer a cancellation
// from ambiguous language, or treat an ID list as a list of confirmations.
export function confirmedUnits(gifts,note) {
  const confirmed = new Set();
  for (const text of note.split(/[.,;:!?\n]|\b(?:but|while|however|whereas)\b/i)) {
    const arriving = /\b(?:still (?:coming|available|on track)|on (?:the way|schedule)|no change (?:to|for)|definitely coming|as planned|not cancel(?:l)?ed)\b/i.test(text);
    // A donor can also confirm a loss, a cancellation, or a delay.
    if (!arriving && (!/\bconfirmed\b/i.test(text) ||
        /\b(?:cancel\w*|withdraw\w*|lost|loss|missing|unavailable|broken|damaged|late|delay\w*|out)\b/i.test(text))) continue;
    if (/\b(?:not (?!cancel(?:l)?ed\b)|no longer|never |unconfirmed|isn['\u2019]t |won['\u2019]t |cannot )/i.test(text)) continue;
    const ids = references(gifts,text);
    if (ids.length===1) confirmed.add(ids[0]);
  }
  return confirmed;
}

export function checkWithdrawals(gifts,note,ids) {
  const confirmed = confirmedUnits(gifts,note);
  for (const id of ids) {
    if (confirmed.has(id)) throw Error(`${id} is explicitly confirmed. Exclude it or ask for clarification.`);
  }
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
  checkWithdrawals(gifts,note,lost);
}
