// 6. Streak: the year's contribution graph, then the longest streak lights up one day at a time.
import { Card } from '../canvas.mjs';
import { fmtDay, fmtInt, fmtRange, monthName, parseDay } from '../util.mjs';

const dayIndex = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / 86400000);
const plural = (n, w) => `${fmtInt(n)} ${w}${n === 1 ? '' : 's'}`;

/** Days to light up: the longest streak where it shows on the graph, else the longest run inside the graph. */
function highlightDays(weeks, longest) {
  const shown = weeks.flat();
  if (longest.len) {
    const a = dayIndex(longest.start);
    const b = dayIndex(longest.end);
    const inView = shown.filter((d) => dayIndex(d.date) >= a && dayIndex(d.date) <= b).map((d) => d.date);
    if (inView.length) return inView;
  }
  let best = [];
  let run = [];
  for (const d of shown) {
    run = d.count > 0 ? [...run, d.date] : [];
    if (run.length > best.length) best = run;
  }
  return best;
}

export default function streak({ data, theme: t, cycle }) {
  const W = 1280;
  const H = 318;
  const { weeks } = data;
  const c = data.contributions;
  const card = new Card({
    id: 'streak',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: 'Contribution streak',
    desc:
      `${fmtInt(data.yearTotal)} contributions in the last year. ${fmtInt(c.total)} total. ` +
      `Current streak ${plural(c.current.len, 'day')}, longest streak ${plural(c.longest.len, 'day')}` +
      (data.sample ? ' (sample data).' : '.'),
  });
  card.heading(40, 50, 'contributions', '// last 12 months');
  if (data.sample) card.sampleBadge();

  const pitch = 16;
  const size = 12.5;
  const x0 = 80;
  const y0 = 108;

  // day and month labels
  [
    [1, 'Mon'],
    [3, 'Wed'],
    [5, 'Fri'],
  ].forEach(([row, label]) =>
    card.add(card.text(x0 - 10, y0 + row * pitch + 10, label, { size: 13, fill: t.muted, anchor: 'end', cls: card.a('fadeIn', 0.1) })),
  );
  let lastLabelCol = -9;
  let lastMonth = -1;
  weeks.forEach((week, w) => {
    const m = parseDay(week[0].date).m;
    if (m !== lastMonth && w - lastLabelCol >= 3 && w < weeks.length - 1) {
      card.add(card.text(x0 + w * pitch, y0 - 10, monthName(m), { size: 13, fill: t.muted, cls: card.a('fadeIn', 0.1 + w * 0.022) }));
      lastLabelCol = w;
    }
    lastMonth = m;
  });

  // the graph
  const pos = new Map();
  weeks.forEach((week, w) =>
    week.forEach((d) => {
      const row = new Date(d.date + 'T00:00:00Z').getUTCDay();
      const x = x0 + w * pitch;
      const y = y0 + row * pitch;
      pos.set(d.date, [x, y]);
      card.add(card.rect(x, y, size, size, { rx: 2.5, fill: t.sq[0] }));
      if (d.level > 0) card.add(card.rect(x, y, size, size, { rx: 2.5, fill: t.sq[d.level], cls: card.a('pop', 0.15 + w * 0.022 + row * 0.01) }));
    }),
  );

  // the streak lights up one day at a time
  const lit = highlightDays(weeks, c.longest);
  const step = Math.min(0.15, 2 / Math.max(lit.length, 1));
  lit.forEach((date, i) => {
    const [x, y] = pos.get(date);
    card.add(card.rect(x, y, size, size, { rx: 2.5, fill: t.strong, cls: card.a('pop', 1.6 + i * step) }));
  });

  // legend
  const gw = weeks.length * pitch - (pitch - size);
  const ly = y0 + 7 * pitch + 28;
  card.add(card.text(x0, ly, `${fmtInt(data.yearTotal)} contributions in the last year`, { size: 13, fill: t.muted, cls: card.a('fade', 1.3) }));
  const legendCells = t.sq.map((fill, i) => card.rect(x0 + gw - 5 * pitch + i * pitch + (pitch - size), ly - 11, size, size, { rx: 2.5, fill }));
  card.add(
    card.group(
      [
        card.text(x0 + gw - 5 * pitch - 6, ly, 'Less', { size: 13, fill: t.muted, anchor: 'end' }),
        ...legendCells,
        card.text(x0 + gw + 8, ly, 'More', { size: 13, fill: t.muted }),
        card.rect(x0 + gw - 5 * pitch - 140, ly - 11, size, size, { rx: 2.5, fill: t.strong }),
        card.text(x0 + gw - 5 * pitch - 140 + size + 8, ly, 'streak', { size: 13, fill: t.muted }),
      ],
      card.a('fade', 1.4),
    ),
  );

  // divider made of squares, then the numbers
  const dx = x0 + gw + 60;
  for (let y = 70; y < H - 30; y += 9) card.add(card.rect(dx, y, 3, 3, { fill: t.border }));
  const sx = dx + 34;
  const blocks = [
    ['total contributions', fmtInt(c.total), c.first ? `${fmtDay(c.first)} - now` : 'none yet'],
    ['current streak', plural(c.current.len, 'day'), c.current.len ? fmtRange(c.current.start, c.current.end) : 'no active streak'],
    ['longest streak', plural(c.longest.len, 'day'), c.longest.len ? fmtRange(c.longest.start, c.longest.end) : 'none yet'],
  ];
  blocks.forEach(([label, value, sub], i) => {
    const y = 78 + i * 82;
    card.add(
      card.group(
        [
          card.text(sx, y, label, { size: 14, fill: t.muted }),
          card.text(sx, y + 29, value, { size: 26, weight: 700, fill: i === 2 ? t.accent : t.text }),
          card.text(sx, y + 50, sub, { size: 14, fill: t.muted }),
        ],
        card.a('fade', 0.5 + i * 0.2),
      ),
    );
  });

  return card;
}
