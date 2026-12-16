// 1. Header: the photo as a grid of squares, the name in a 5x7 pixel font on a contribution
//    graph, then role and location.
import { Card } from '../canvas.mjs';
import { pixelText } from '../pixelfont.mjs';
import { charW, n2, rng, wrap } from '../util.mjs';

export default function header({ config, avatar, theme: t, cycle }) {
  const W = 1280;
  const H = 420;
  const card = new Card({
    id: 'header',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: config.name,
    desc: `${config.role} ${config.location}.`,
  });

  // ---------- photo: N x N rounded squares, background = empty squares ----------
  const { n, levels } = avatar;
  const area = 340;
  const pitch = area / n;
  const size = Math.round(pitch * 0.82 * 100) / 100;
  const rx = Math.round(size * 0.22 * 100) / 100;
  const ax = 40;
  const ay = (H - area) / 2;
  card.def(
    `<pattern id="ag" x="${ax}" y="${n2(ay)}" width="${n2(pitch)}" height="${n2(pitch)}" patternUnits="userSpaceOnUse">` +
      card.rect(0, 0, size, size, { rx, fill: t.sq[0] }) +
      '</pattern>',
  );
  card.add(card.rect(ax, ay, n * pitch, n * pitch, { fill: 'url(#ag)' }));
  const centre = (n - 1) / 2;
  const far = Math.hypot(centre, centre);
  const jitter = rng('avatar');
  for (let i = 0; i < n * n; i++) {
    const level = levels[i];
    if (level < 0) continue;
    const col = i % n;
    const row = Math.floor(i / n);
    // Flip the shades per mode: dark pixels get the most ink on a light card, bright pixels on a dark card.
    const ink = t.mode === 'light' ? 6 - level : level;
    const start = 0.1 + (Math.hypot(col - centre, row - centre) / far) * 1.5 + jitter() * 0.12;
    card.add(card.rect(ax + col * pitch, ay + row * pitch, size, size, { rx, fill: t.ink[ink], cls: card.a('pop', start) }));
  }

  // ---------- name: pixel font on a grid that starts as a random contribution graph ----------
  const gx = 440;
  const gw = W - gx - 40;
  const word = pixelText(config.name);
  const cols = Math.max(36, word.cols + 8);
  const rows = 9;
  const gp = Math.min(22, gw / cols);
  const gs = Math.round(gp * 0.8 * 100) / 100;
  const grx = Math.round(gs * 0.2 * 100) / 100;
  const gy = 40;
  const col0 = Math.floor((cols - word.cols) / 2);
  const row0 = 1;
  card.def(
    `<pattern id="ng" x="${gx}" y="${gy}" width="${n2(gp)}" height="${n2(gp)}" patternUnits="userSpaceOnUse">` +
      card.rect(0, 0, gs, gs, { rx: grx, fill: t.sq[0] }) +
      '</pattern>',
  );
  card.add(card.rect(gx, gy, cols * gp, rows * gp, { fill: 'url(#ng)' }));

  const lit = new Set(word.cells.map((c) => (c.row + row0) * cols + (c.col + col0)));
  const r = rng(`name:${config.name}`);
  const nameRects = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const x = gx + col * gp;
      const y = gy + row * gp;
      const v = r();
      // Background cells stay at levels 1-2 so the lit name (level 4) always reads clearly.
      const level = lit.has(i) ? (v < 0.25 ? 0 : 1 + Math.floor(r() * 3)) : v < 0.58 ? 0 : v < 0.88 ? 1 : 2;
      if (level > 0) {
        const start = 0.15 + (col / cols) * 0.9 + r() * 0.2;
        card.add(card.rect(x, y, gs, gs, { rx: grx, fill: t.sq[level], cls: card.a('pop', start) }));
      }
      if (lit.has(i)) {
        const start = 1.35 + ((col - col0) / word.cols) * 1.2 + row * 0.015;
        card.add(card.rect(x, y, gs, gs, { rx: grx, fill: t.sq[4], cls: card.a('pop', start) }));
        nameRects.push(card.rect(x, y, gs, gs, { rx: grx }));
      }
    }

  // A soft slanted light that sweeps across the name's squares once per loop (invisible at rest).
  if (nameRects.length) {
    card.def(`<clipPath id="nc">${nameRects.join('')}</clipPath>`);
    card.def(
      `<linearGradient id="sg" x1="0" x2="1" y1="0" y2="0">` +
        `<stop offset="0" stop-color="${t.glow}" stop-opacity="0"/>` +
        `<stop offset=".5" stop-color="${t.glow}" stop-opacity="${t.mode === 'light' ? 0.7 : 0.6}"/>` +
        `<stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></linearGradient>`,
    );
    const nx = gx + col0 * gp;
    const ny = gy + row0 * gp;
    const nw = word.cols * gp;
    const nh = 7 * gp;
    const band = 130;
    const skew = Math.tan((18 * Math.PI) / 180);
    const shift = skew * (ny + nh / 2); // undo the skew's sideways shift at the name's height
    card.add(
      `<g clip-path="url(#nc)"><g transform="skewX(-18)">` +
        card.rect(nx - band - 40 + shift, ny - 10, band, nh + 20, {
          fill: 'url(#sg)',
          opacity: 0,
          cls: card.anim.sweep(3.1, 1.6, Math.round(nw + band + 80)),
        }) +
        '</g></g>',
    );
  }

  // ---------- role and location ----------
  const roleSize = 19;
  const roleLines = wrap(config.role, Math.floor(gw / charW(roleSize)));
  let y = gy + rows * gp + 46;
  roleLines.forEach((line, i) => {
    card.add(card.text(gx, y, line, { size: roleSize, cls: card.a('fade', 2.5 + i * 0.15) }));
    y += 28;
  });
  y += 16;
  // a small map pin drawn in squares
  const pin = ['.###.', '#####', '##.##', '#####', '.###.', '..#..'];
  const ps = 3;
  const pinCells = [];
  pin.forEach((line, row) =>
    [...line].forEach((c, col) => {
      if (c === '#') pinCells.push(card.rect(gx + col * (ps + 0.6), y - 16 + row * (ps + 0.6), ps, ps, { fill: t.sq[4] }));
    }),
  );
  card.add(card.group(pinCells, card.a('pop', 2.85)));
  card.add(card.text(gx + 30, y, config.location, { size: 17, fill: t.muted, cls: card.a('fade', 2.9) }));

  return card;
}
