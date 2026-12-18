import munkres from 'munkres-js';

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function ids(rows, kind, limit) {
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= limit, `Supply 1-${limit} ${kind}.`);
  const set = new Set();
  for (const item of rows) {
    check(typeof item?.id === 'string' && /^[A-Z0-9][A-Z0-9_-]{0,11}$/.test(item.id),
      `Invalid ID in ${kind}. Use 1-12 uppercase letters, numbers, hyphens or underscores.`);
    check(!set.has(item.id), `Duplicate ID: ${item.id}.`);
    set.add(item.id);
  }
  return set;
}

function label(value) {
  check(typeof value === 'string' && value.trim() && value.length <= 50 && !/[\p{Cc}\p{Cf}]/u.test(value),
    'Use a short, single-line drive name and gift names (up to 50 characters).');
  return value.trim();
}

// Keep only fields the desk needs. Never pass through extra donor/recipient columns.
export function validate(input) {
  const name = label(input?.name);
  const giftIds = ids(input.gifts, 'gifts', 250);
  const gifts = input.gifts.map(g => ({ id: g.id, name: label(g.name) }));
  ids(input.tags, 'tags', 200);
  const missing = input.missing ?? [];
  check(Array.isArray(missing) && missing.every(id => giftIds.has(id)) &&
    new Set(missing).size === missing.length, 'Invalid missing stock.');
  const taken = new Set(missing);
  const tags = input.tags.map(({ id, wishes, assigned = null, wrapped = false }) => {
    check(Array.isArray(wishes) && wishes.length && new Set(wishes).size === wishes.length &&
      wishes.every(w => giftIds.has(w)), `Check the wish list for ${id}.`);
    check(typeof wrapped === 'boolean' && (!wrapped || assigned), `Check the wrap status of ${id}.`);
    if (assigned !== null) {
      check(wishes.includes(assigned) && !taken.has(assigned), `Invalid or unavailable gift for ${id}.`);
      taken.add(assigned);
    }
    return { id, wishes, assigned, wrapped };
  });
  return { name, gifts, tags, missing: [...missing] };
}

// Follow alternating paths from all uncovered tags. Every reachable free unit
// must have an owner, otherwise the matching could be enlarged.
function shortage(tags, free) {
  const owners = new Map(tags.filter(t => t.assigned).map(t => [t.assigned, t]));
  const queue = tags.filter(t => !t.assigned);
  if (!queue.length) return null;
  const reached = new Set(queue.map(t => t.id));
  const usable = new Set(), blocked = new Set();
  for (const tag of queue) {
    for (const id of tag.wishes) {
      if (!free.has(id)) {
        blocked.add(id);
        continue;
      }
      usable.add(id);
      const owner = owners.get(id);
      check(owner, 'Found an unused eligible gift.');
      if (!reached.has(owner.id)) {
        reached.add(owner.id);
        queue.push(owner);
      }
    }
  }
  return { tags: [...reached], gifts: [...usable], blocked: [...blocked], gap: reached.size - usable.size };
}

export function plan(input, { lost = [], back = [], hold = [] } = {}) {
  const drive = validate(input);
  const known = new Set(drive.gifts.map(g => g.id));
  const unavailable = new Set(drive.missing);
  check([lost, back, hold].every(list => Array.isArray(list) && list.every(id => typeof id === 'string')),
    'Stock changes must be lists of IDs.');
  check(hold.every(id => drive.tags.some(t => t.id === id && t.assigned && !t.wrapped)),
    'Only matched, unwrapped tags can be held.');
  const fixed = new Set(drive.tags.filter(t => t.wrapped || hold.includes(t.id)).map(t => t.assigned));
  for (const id of lost) {
    check(known.has(id), `Gift ${id} is not in stock (unknown ID).`);
    check(!unavailable.has(id), `Gift ${id} is not in stock (currently missing; use back to restore it, or omit it if unchanged).`);
    check(!fixed.has(id), `${id} is locked. Verify its wrap status first.`);
    unavailable.add(id);
  }
  for (const id of back) {
    check(known.has(id), `Gift ${id} is not missing (unknown ID).`);
    check(drive.missing.includes(id) && unavailable.delete(id), `Gift ${id} is not missing (already in stock; use lost to withdraw it, or omit it if unchanged).`);
  }
  drive.missing = [...unavailable];
  const open = drive.tags.filter(t => !t.wrapped && !hold.includes(t.id));
  const stock = [...known].filter(id => !unavailable.has(id) && !fixed.has(id));
  const free = new Set(stock);
  // One more covered tag beats every possible move; one less move beats
  // every possible preference improvement. Separate dummy slots permit gaps.
  const move = open.length * known.size + 1;
  const gap = (open.length + 1) * move;
  const costs = open.map(t => {
    const ranks = new Map(t.wishes.map((id, i) => [id, i]));
    return stock.map(id => ranks.has(id)
      ? ranks.get(id) + (t.assigned && t.assigned !== id ? move : 0)
      : 3 * gap).concat(Array(open.length).fill(gap + (t.assigned ? move : 0)));
  });
  const changes = [];
  if (open.length) {
    for (const [i, j] of munkres(costs)) {
      const tag = open[i];
      const to = stock[j] ?? null;
      if (tag.assigned === to) continue;
      changes.push({ tag: tag.id, from: tag.assigned, to });
      tag.assigned = to;
    }
  }
  return {
    drive: validate(drive), changes, shortage: shortage(open, free),
    matched: drive.tags.filter(t => t.assigned).length,
    direct: input.tags.filter(t => t.assigned && !unavailable.has(t.assigned)).length
  };
}
