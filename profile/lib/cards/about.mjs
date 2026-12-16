// 2. About: a `git log --graph` panel. One commit per line of the config, newest first.
import { Card } from '../canvas.mjs';
import { charW, sha1, textW } from '../util.mjs';

/** Wrap with a shorter first line (it shares its row with the hash and refs). */
function wrapFirst(text, first, rest) {
  const lines = [];
  let line = '';
  let max = first;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (!line) line = word;
    else if (line.length + 1 + word.length <= max) line += ' ' + word;
    else {
      lines.push(line);
      line = word;
      max = rest;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export const commitHash = (item) => sha1(`${item.message}\n${item.date}`).slice(0, 7);

export default function about({ config, theme: t, cycle }) {
  const W = 1280;
  const fs = 16;
  const cw = charW(fs);
  const lh = 27;
  const gx = 56; // graph column centre
  const hashX = 86;
  const msgX = hashX + 8 * cw;
  const dateW = Math.max(...config.about.map((it) => textW(it.date, fs))) + 32;
  const msgRight = W - 40 - dateW;
  const refs = '(HEAD -> main) ';

  const items = config.about.map((it, i) => {
    const refW = i === 0 ? textW(refs, fs) : 0;
    return {
      ...it,
      hash: commitHash(it),
      lines: wrapFirst(it.message, Math.floor((msgRight - msgX - refW) / cw), Math.floor((msgRight - msgX) / cw)),
    };
  });

  const top = 136;
  let height = top;
  for (const it of items) height += it.lines.length * lh + 14;
  height += 18;

  const card = new Card({
    id: 'about',
    width: W,
    height,
    theme: t,
    cycle,
    title: 'About',
    desc: items.map((it) => `${it.hash} ${it.message} (${it.date})`).join(' '),
  });

  // terminal title bar: three window squares and the path
  [t.sq[2], t.sq[3], t.sq[4]].forEach((c, i) => card.add(card.rect(26 + i * 20, 20, 12, 12, { rx: 3, fill: c })));
  card.add(card.text(W / 2, 31, `~/${config.github.organization} - git log`, { size: 13, fill: t.muted, anchor: 'middle' }));
  card.add(card.rect(1, 52, W - 2, 1, { fill: t.border }));

  card.add(card.text(40, 94, '$', { size: fs, weight: 700, fill: t.accent, cls: card.a('fade', 0.05) }));
  card.add(card.text(40 + 2 * cw, 94, 'git log --graph', { size: fs, cls: card.a('fade', 0.1) }));

  // the branch line draws down as the commits appear
  const step = 0.5;
  const first = 0.4;
  let y = top;
  const nodeYs = items.map((it) => {
    const ny = y - 5;
    y += it.lines.length * lh + 14;
    return ny;
  });
  if (items.length > 1) {
    card.add(
      card.rect(gx - 2, nodeYs[0], 4, nodeYs.at(-1) - nodeYs[0], {
        fill: t.sq[2],
        cls: card.a('growY', first, (items.length - 1) * step),
      }),
    );
  }

  y = top;
  items.forEach((it, i) => {
    const s = first + i * step;
    const ny = nodeYs[i];
    if (i === 0) card.add(card.rect(gx - 11, ny - 11, 22, 22, { rx: 5, stroke: t.sq[4], sw: 2, cls: card.a('pop', s) }));
    card.add(card.rect(gx - 7, ny - 7, 14, 14, { rx: 3, fill: i === 0 ? t.strong : t.sq[4], cls: card.a('pop', s) }));
    card.add(card.text(hashX, y, it.hash, { size: fs, weight: 700, fill: t.accent, cls: card.a('fade', s + 0.05) }));
    let x = msgX;
    if (i === 0) {
      card.add(card.text(x, y, refs.trim(), { size: fs, weight: 700, fill: t.strong, cls: card.a('fade', s + 0.1) }));
      x += textW(refs, fs);
    }
    it.lines.forEach((line, j) => {
      card.add(card.text(j === 0 ? x : msgX, y + j * lh, line, { size: fs, cls: card.a('fade', s + 0.12 + j * 0.08) }));
    });
    card.add(card.text(W - 40, y, it.date, { size: fs, fill: t.muted, anchor: 'end', cls: card.a('fade', s + 0.2) }));
    y += it.lines.length * lh + 14;
  });

  return card;
}
