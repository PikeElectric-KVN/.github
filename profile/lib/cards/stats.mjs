// 4. Stats (half width): towers of stacked squares on a log scale, the number on top.
import { Card } from '../canvas.mjs';
import { fmtInt } from '../util.mjs';

const MAX_ROWS = 10;

/** Log scale so a 3 next to a 3,000 still shows: any non-zero value gets at least one row. */
export function towerRows(value, max) {
  if (value <= 0) return 0;
  return Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(Math.max(max, 1) + 1)) * MAX_ROWS));
}

export default function stats({ data, theme: t, cycle }) {
  const W = 630;
  const H = 400;
  const tot = data.totals;
  const metrics = [
    ['commits', tot.commits],
    ['PRs', tot.prs],
    ['issues', tot.issues],
    ['stars', tot.stars],
    ['repos', tot.repos],
  ];
  const card = new Card({
    id: 'stats',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: 'GitHub stats',
    desc:
      metrics.map(([k, v]) => `${fmtInt(v)} ${k}`).join(', ') +
      `, ${fmtInt(tot.followers)} followers${data.sample ? ' (sample data)' : ''}.`,
  });
  card.heading(36, 50, 'stats', '// all-time, public');
  if (data.sample) card.sampleBadge();

  const max = Math.max(...metrics.map(([, v]) => v));
  const base = 318;
  const sq = 16;
  const gap = 4;
  const across = 3;
  const towerW = across * sq + (across - 1) * gap;
  const slot = (W - 72) / metrics.length;

  card.add(card.rect(36, base + 6, W - 72, 2, { rx: 1, fill: t.border }));
  metrics.forEach(([label, value], i) => {
    const cx = 36 + slot * (i + 0.5);
    const x0 = cx - towerW / 2;
    const rows = towerRows(value, max);
    const s0 = 0.3 + i * 0.22;
    for (let r = 0; r < Math.max(rows, 1); r++) {
      const y = base - (r + 1) * (sq + gap) + gap;
      const fill = rows === 0 ? t.sq[0] : t.ink[Math.min(6, 1 + Math.round((r / (MAX_ROWS - 1)) * 5))];
      const cells = [];
      for (let c = 0; c < across; c++) cells.push(card.rect(x0 + c * (sq + gap), y, sq, sq, { rx: 3, fill }));
      card.add(card.group(cells, card.a('drop', s0 + r * 0.08)));
    }
    const topY = base - Math.max(rows, 1) * (sq + gap) + gap;
    const sDone = s0 + Math.max(rows, 1) * 0.08 + 0.25;
    card.add(card.text(cx, topY - 12, fmtInt(value), { size: 20, weight: 700, anchor: 'middle', cls: card.a('pop', sDone) }));
    card.add(card.text(cx, base + 34, label, { size: 14, fill: t.muted, anchor: 'middle', cls: card.a('fade', 0.2 + i * 0.06) }));
  });

  card.add(
    card.text(36, H - 24, `log scale  ·  ${fmtInt(tot.followers)} followers`, {
      size: 13,
      fill: t.muted,
      cls: card.a('fade', 1.6),
    }),
  );
  return card;
}
