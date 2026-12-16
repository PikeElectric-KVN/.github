// 9. Footer: `git push origin main`, a bar of squares filling up, then "Everything up-to-date".
import { Card } from '../canvas.mjs';
import { charW, textW } from '../util.mjs';

export default function footer({ config, theme: t, cycle }) {
  const W = 1280;
  const H = 204;
  const fs = 17;
  const cw = charW(fs);
  const card = new Card({
    id: 'footer',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: 'git push origin main',
    desc: 'git push origin main. Everything up-to-date.',
  });

  // prompt, then the command typed one character at a time
  const path = `~/${config.github.organization}`;
  let x = 40;
  const y1 = 62;
  card.add(card.text(x, y1, path, { size: fs, weight: 700, fill: t.accent, cls: card.a('fade', 0.1) }));
  x += textW(path, fs) + cw;
  card.add(card.text(x, y1, '(main)', { size: fs, fill: t.muted, cls: card.a('fade', 0.2) }));
  x += textW('(main)', fs) + cw;
  card.add(card.text(x, y1, '$', { size: fs, weight: 700, cls: card.a('fade', 0.3) }));
  x += 2 * cw;
  [...'git push origin main'].forEach((ch, i) => {
    if (ch !== ' ') card.add(card.text(x + i * cw, y1, ch, { size: fs, cls: card.a('show', 0.6 + i * 0.06) }));
  });

  // progress bar of squares
  const y2 = 112;
  card.add(card.text(40, y2, 'Writing objects:', { size: fs, fill: t.muted, cls: card.a('fade', 1.85) }));
  const bx = 40 + textW('Writing objects: ', fs) + 8;
  const count = 40;
  const p = 20;
  const s = 16;
  for (let i = 0; i < count; i++) {
    const bxI = bx + i * p;
    card.add(card.rect(bxI, y2 - 15, s, s, { rx: 3, fill: t.sq[0] }));
    card.add(card.rect(bxI, y2 - 15, s, s, { rx: 3, fill: t.ink[1 + Math.round((i / (count - 1)) * 5)], cls: card.a('pop', 1.95 + i * 0.035) }));
  }
  card.add(card.text(bx + count * p + 10, y2, '100%', { size: fs, weight: 700, cls: card.a('pop', 3.45) }));

  // result line and a blinking block cursor
  const y3 = 160;
  const done = 'Everything up-to-date';
  card.add(card.text(40, y3, done, { size: fs, weight: 700, fill: t.text, cls: card.a('fade', 3.65) }));
  const cx = 40 + textW(done, fs) + cw;
  card.add(card.group(card.rect(cx, y3 - 15, cw, 19, { fill: t.sq[4], cls: card.anim.blink() }), card.a('fadeIn', 3.8)));
  return card;
}
