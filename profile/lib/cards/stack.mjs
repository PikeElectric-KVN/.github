// 3. Stack: square tiles, 8 per row, each with a logo and a name, flipping in one by one.
import { Card } from '../canvas.mjs';
import { iconSvg } from '../icons.mjs';
import { charW, wrapLines } from '../util.mjs';

export default function stack({ config, theme: t, cycle }) {
  const W = 1280;
  const perRow = 8;
  const gap = 16;
  const pad = 40;
  const tile = (W - 2 * pad - (perRow - 1) * gap) / perRow;
  const rows = Math.ceil(config.stack.length / perRow);
  const top = 82;
  const H = top + rows * tile + (rows - 1) * gap + 36;

  const card = new Card({
    id: 'stack',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: 'Stack',
    desc: config.stack.map((s) => s.name).join(', '),
  });
  card.heading(pad, 50, 'stack', `// ${config.stack.length} tools I build with`);

  const nameSize = 15;
  const maxChars = Math.floor((tile - 14) / charW(nameSize));
  const iconSize = 46;
  config.stack.forEach((item, i) => {
    const x = pad + (i % perRow) * (tile + gap);
    const y = top + Math.floor(i / perRow) * (tile + gap);
    const lines = wrapLines(item.name, maxChars, 2);
    const iconY = y + (lines.length > 1 ? 22 : 30);
    const textY = iconY + iconSize + 26;
    const parts = [
      card.rect(x, y, tile, tile, { rx: 10, fill: t.sq[0] }),
      iconSvg(item.icon ?? 'generic', x + (tile - iconSize) / 2, iconY, iconSize, t.accent),
      ...lines.map((line, j) =>
        card.text(x + tile / 2, textY + j * 18, line, { size: nameSize, weight: 700, anchor: 'middle' }),
      ),
    ];
    card.add(card.group(parts, card.a('flip', 0.3 + i * 0.1)));
  });

  return card;
}
