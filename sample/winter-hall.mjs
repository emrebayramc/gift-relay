import sample from './holly-house.json' with { type: 'json' };

const giftId = i => `G${String(i + 1).padStart(3, '0')}`;

// Each collection table has five tags, one of which is already wrapped.
// Sample three other acceptable products per tag, without consulting the solver.
export function winterHall(size = 200, seed = 12172026) {
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const draw = list => list[Math.floor(random() * list.length)];
  const gifts = Array.from({ length: size + 12 }, (_, i) => ({
    id: giftId(i), name: sample.gifts[i % sample.gifts.length].name
  }));
  const tags = Array.from({ length: size }, (_, i) => {
    const choices = [gifts[i]];
    while (choices.length < 4) {
      const alternative = draw(gifts);
      if (!choices.some(g => g.name === alternative.name)) choices.push(alternative);
    }
    // Some first choices became available after the original allocation.
    if (random() < 0.35) [choices[0],choices[1]] = [choices[1],choices[0]];
    return {
      id: `T${String(i + 1).padStart(3, '0')}`, wishes: choices.map(g => g.id),
      assigned: giftId(i), wrapped: i % 5 === 4
    };
  });
  const lost = new Set();
  const open = tags.filter(t => !t.wrapped);
  while (lost.size < 12) lost.add(draw(open).assigned);
  const delta = { lost: [...lost].sort(), back: [] };
  const note = `The van with these twelve donations is cancelled: ${delta.lost.join(', ')}. All other units are confirmed. Can you cover as many tags as possible?`;
  return { drive: { name: 'Winter Hall', gifts, tags, missing: [] }, delta, note };
}
