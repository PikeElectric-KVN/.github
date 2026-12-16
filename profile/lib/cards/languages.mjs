// 5. Languages (half width): a 10x10 grid, one square per 1%, filling in square by square.
import { Card } from '../canvas.mjs';

const MAX_NAMED = 6;

/** Top languages (at least 1% each) plus "Other", as whole squares that add up to 100. */
export function languageSquares(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  const named = languages.filter((l) => l.size / total >= 0.01).slice(0, MAX_NAMED);
  const otherSize = total - named.reduce((s, l) => s + l.size, 0);
  const rows = named.map((l) => ({ name: l.name, share: l.size / total }));
  if (otherSize > 0) rows.push({ name: 'Other', share: otherSize / total });
  // largest remainder, so the squares always total exactly 100
  const exact = rows.map((r) => r.share * 100);
  const squares = exact.map(Math.floor);
  let left = 100 - squares.reduce((a, b) => a + b, 0);
  exact
    .map((v, i) => [v - Math.floor(v), i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .forEach(([, i]) => {
      if (left > 0) {
        squares[i]++;
        left--;
      }
    });
  return rows.map((r, i) => ({ ...r, squares: squares[i] }));
}

export default function languages({ data, theme: t, cycle }) {
  const W = 630;
  const H = 400;
  const rows = languageSquares(data.languages);
  const card = new Card({
    id: 'languages',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: 'Languages',
    desc: rows.length
      ? rows.map((r) => `${r.name} ${(r.share * 100).toFixed(1)}%`).join(', ') + (data.sample ? ' (sample data).' : '.')
      : 'No language data yet.',
  });
  card.heading(36, 50, 'languages', '// by bytes');
  if (data.sample) card.sampleBadge();

  // colours by rank: the biggest language gets the most ink, "Other" the least
  const named = rows.filter((r) => r.name !== 'Other');
  const colorOf = (r, i) =>
    r.name === 'Other' ? t.ink[0] : t.ink[named.length === 1 ? 6 : Math.round(6 - (i / (named.length - 1)) * (named.length <= 3 ? 4 : 5))];

  const pitch = 26;
  const size = 21;
  const gx = 36;
  const gy = 80;
  const owner = [];
  rows.forEach((r, i) => {
    for (let k = 0; k < r.squares; k++) owner.push(colorOf(r, i));
  });
  for (let i = 0; i < 100; i++) {
    const x = gx + (i % 10) * pitch;
    const y = gy + Math.floor(i / 10) * pitch;
    card.add(card.rect(x, y, size, size, { rx: 4, fill: t.sq[0] }));
    if (owner[i]) card.add(card.rect(x, y, size, size, { rx: 4, fill: owner[i], cls: card.a('pop', 0.25 + i * 0.018) }));
  }

  const lx = gx + 10 * pitch + 30;
  if (!rows.length) {
    card.add(card.text(lx, gy + 24, 'No language data yet', { size: 15, fill: t.muted }));
  }
  rows.forEach((r, i) => {
    const y = gy + 18 + i * 34;
    const parts = [
      card.rect(lx, y - 14, 16, 16, { rx: 3, fill: colorOf(r, i) }),
      card.text(lx + 28, y, r.name, { size: 16, weight: 700 }),
      card.text(W - 36, y, `${(r.share * 100).toFixed(1)}%`, { size: 15, fill: t.muted, anchor: 'end' }),
    ];
    card.add(card.group(parts, card.a('fade', 0.4 + i * 0.12)));
  });

  card.add(card.text(36, H - 24, 'each square = 1%  ·  public, non-fork repos', { size: 13, fill: t.muted, cls: card.a('fade', 1.6) }));
  return card;
}
