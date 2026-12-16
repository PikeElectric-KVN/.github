// 8. Links: small buttons with a logo (each is wrapped in a link in the README).
import { Card } from '../canvas.mjs';
import { iconSvg } from '../icons.mjs';

const ARROW = ['..###', '...##', '..#.#', '.#...', '#....'];

export default function linkButton({ link, theme: t, cycle }) {
  const W = 300;
  const H = 84;
  const card = new Card({
    id: `link-${link.label}`,
    width: W,
    height: H,
    theme: t,
    cycle,
    title: link.label,
    desc: link.url.replace(/^mailto:/, ''),
  });
  card.add(card.rect(16, 16, 52, 52, { rx: 10, fill: t.sq[0], cls: card.a('pop', 0.1) }));
  card.add(card.group(iconSvg(link.icon, 28, 28, 28, t.accent), card.a('pop', 0.3)));
  card.add(card.text(86, 51, link.label, { size: 22, weight: 700, cls: card.a('fade', 0.4) }));
  const cells = [];
  ARROW.forEach((line, r) =>
    [...line].forEach((ch, c) => {
      if (ch === '#') cells.push(card.rect(W - 46 + c * 4.6, 30 + r * 4.6, 3.6, 3.6, { fill: t.sq[4] }));
    }),
  );
  card.add(card.group(cells, card.a('pop', 0.55)));
  return card;
}
