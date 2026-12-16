// 7. Projects: a heading card, then one half-width card per repository (each is a link in the README).
import { Card } from '../canvas.mjs';
import { charW, sha1, textW, wrapLines } from '../util.mjs';

// GitHub's linguist colours, used when fetched data has no colour for the language.
const LANGUAGE_COLORS = {
  Bicep: '#519aba',
  HCL: '#844FBA',
  PowerShell: '#012456',
  Python: '#3572A5',
  Shell: '#89e051',
  Dockerfile: '#384d54',
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Go: '#00ADD8',
  YAML: '#cb171e',
  HTML: '#e34c26',
  CSS: '#663399',
  'C#': '#178600',
};

export function projectsHeading({ config, theme: t, cycle }) {
  const W = 1280;
  const H = 124;
  const card = new Card({
    id: 'projects',
    width: W,
    height: H,
    theme: t,
    cycle,
    title: 'Projects',
    desc: `${config.projects.length} featured repositories from ${config.github.organization}.`,
  });
  card.heading(40, 56, 'projects', `// ${config.projects.length} featured repositories`);
  card.add(card.text(66, 90, `${config.github.organization}  ·  click a card to open it`, { size: 14, fill: t.muted, cls: card.a('fade', 0.4) }));

  // a decorative wave of squares on the right
  const cols = 24;
  const rows = 4;
  const p = 16;
  const x0 = W - 40 - cols * p + (p - 12);
  const y0 = (H - rows * p) / 2;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const v = Math.sin(c / 3.2 - r * 0.9) * 0.5 + 0.5;
      const level = Math.round(v * 4);
      card.add(card.rect(x0 + c * p, y0 + r * p, 12, 12, { rx: 2.5, fill: t.sq[0] }));
      if (level > 0) card.add(card.rect(x0 + c * p, y0 + r * p, 12, 12, { rx: 2.5, fill: t.sq[level], cls: card.a('pop', 0.2 + c * 0.05 + r * 0.03) }));
    }
  return card;
}

/** GitHub-style 5x5 mirrored identicon made from the repo name. */
function identicon(card, name, x, y, t) {
  const bits = parseInt(sha1(name).slice(0, 8), 16);
  const p = 9;
  const s = 7.5;
  let k = 0;
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 5; r++) {
      const on = (bits >> k++) & 1;
      for (const col of new Set([c, 4 - c])) {
        card.add(card.rect(x + col * p, y + r * p, s, s, { rx: 1.5, fill: t.sq[0] }));
        if (on) card.add(card.rect(x + col * p, y + r * p, s, s, { rx: 1.5, fill: t.ink[5], cls: card.a('pop', 0.1 + (col + r) * 0.05) }));
      }
    }
}

export function projectCard({ project, data, theme: t, cycle }) {
  const W = 630;
  const H = 230;
  const owner = new URL(project.url).pathname.split('/').filter(Boolean)[0] ?? '';
  const card = new Card({
    id: `project-${project.name}`,
    width: W,
    height: H,
    theme: t,
    cycle,
    title: project.name,
    desc: `${project.description} Language: ${project.language}. Tags: ${project.tags.join(', ')}.`,
  });

  identicon(card, project.name, W - 32 - 45, 28, t);
  card.add(card.text(32, 42, `${owner} /`, { size: 14, fill: t.muted, cls: card.a('fade', 0.2) }));
  const nameSize = Math.min(26, Math.floor((W - 64 - 70) / (charW(1) * project.name.length)));
  card.add(card.text(32, 74, project.name, { size: nameSize, weight: 700, fill: t.accent, cls: card.a('fade', 0.3) }));

  const descSize = 16;
  wrapLines(project.description, Math.floor((W - 64) / charW(descSize)), 3).forEach((line, i) =>
    card.add(card.text(32, 114 + i * 24, line, { size: descSize, cls: card.a('fade', 0.5 + i * 0.1) })),
  );

  // language square, then tags as chips while they fit
  const fetchedColor = data.languages.find((l) => l.name === project.language)?.color;
  const langColor = fetchedColor ?? LANGUAGE_COLORS[project.language] ?? t.accent;
  const by = 198;
  card.add(
    card.group(
      [
        card.rect(32, by - 12, 14, 14, { rx: 3, fill: langColor }),
        card.text(54, by, project.language, { size: 14, fill: t.muted }),
      ],
      card.a('pop', 0.9),
    ),
  );
  let x = 54 + textW(project.language, 14) + 22;
  project.tags.forEach((tag, i) => {
    const w = textW(tag, 13) + 20;
    if (x + w > W - 32) return;
    card.add(
      card.group(
        [
          card.rect(x, by - 18, w, 26, { rx: 6, fill: t.sq[0], stroke: t.border }),
          card.text(x + w / 2, by, tag, { size: 13, fill: t.accent, anchor: 'middle' }),
        ],
        card.a('pop', 1.05 + i * 0.12),
      ),
    );
    x += w + 10;
  });
  return card;
}
