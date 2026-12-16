#!/usr/bin/env node
// Draws every card twice (light and dark) into profile/cards/ and writes the README.
// Reads profile/config.json and, if present, profile/data/github.json (from fetch.mjs).
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import about from './lib/cards/about.mjs';
import footer from './lib/cards/footer.mjs';
import header from './lib/cards/header.mjs';
import languages, { languageSquares } from './lib/cards/languages.mjs';
import linkButton from './lib/cards/links.mjs';
import { projectCard, projectsHeading } from './lib/cards/projects.mjs';
import stack from './lib/cards/stack.mjs';
import stats from './lib/cards/stats.mjs';
import streak from './lib/cards/streak.mjs';
import { avatarGrid } from './lib/avatar.mjs';
import { loadData } from './lib/data.mjs';
import { makeTheme } from './lib/theme.mjs';
import { esc, fmtInt } from './lib/util.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');
const outDir = path.join(here, 'cards');
const MODES = ['light', 'dark'];

const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const data = await loadData(path.join(here, 'data', 'github.json'));
const avatar = await avatarGrid(path.join(here, config.photo.file), config.photo);
const themes = Object.fromEntries(MODES.map((m) => [m, makeTheme(config.theme[m], m)]));
const cycles = config.animation?.cycleSeconds ?? {};
const cycleFor = (key) => cycles[key] ?? cycles.default ?? 12;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- what goes in the README, row by row ----------
const sampleNote = data.sample ? ' (sample data)' : '';
const t = data.totals;
const c = data.contributions;
const langs = languageSquares(data.languages);

const entry = (file, key, build, alt, width, href, extra = {}) => ({ file, key, build, alt, width, href, extra });
const rows = [
  [entry('header', 'header', header, `${config.name}: ${config.role} Based in ${config.location}.`, '100%')],
  [entry('about', 'about', about, `About ${config.name}, as a git log: ` + config.about.map((a) => `${a.message} (${a.date})`).join(' '), '100%')],
  [entry('stack', 'stack', stack, `Tech stack: ${config.stack.map((s) => s.name).join(', ')}.`, '100%')],
  [
    entry(
      'stats',
      'stats',
      stats,
      `GitHub stats${sampleNote}: ${fmtInt(t.commits)} commits, ${fmtInt(t.prs)} pull requests, ${fmtInt(t.issues)} issues, ` +
        `${fmtInt(t.stars)} stars, ${fmtInt(t.repos)} public repositories, ${fmtInt(t.followers)} followers.`,
      '49%',
    ),
    entry(
      'languages',
      'languages',
      languages,
      langs.length
        ? `Languages by bytes${sampleNote}: ` + langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ') + '.'
        : 'Languages: no language data yet.',
      '49%',
    ),
  ],
  [
    entry(
      'streak',
      'streak',
      streak,
      `Contribution graph for the last 12 months${sampleNote}: ${fmtInt(data.yearTotal)} contributions in the last year, ` +
        `${fmtInt(c.total)} in total. Current streak ${fmtInt(c.current.len)} days, longest streak ${fmtInt(c.longest.len)} days.`,
      '100%',
    ),
  ],
  [entry('projects', 'projects', projectsHeading, 'Projects', '100%')],
];
for (let i = 0; i < config.projects.length; i += 2) {
  rows.push(
    config.projects.slice(i, i + 2).map((project) =>
      entry(`project-${slug(project.name)}`, 'projects', projectCard, `${project.name}: ${project.description} (${project.language}; ${project.tags.join(', ')})`, '49%', project.url, { project }),
    ),
  );
}
rows.push(config.links.map((link) => entry(`link-${slug(link.label)}`, 'links', linkButton, link.label, '23%', link.url, { link })));
rows.push([entry('footer', 'footer', footer, 'git push origin main: Everything up-to-date.', '100%')]);

// ---------- draw ----------
await mkdir(outDir, { recursive: true });
const written = new Set();
for (const e of rows.flat()) {
  for (const mode of MODES) {
    const card = e.build({ config, data, avatar, theme: themes[mode], cycle: cycleFor(e.key), ...e.extra });
    const svg = await card.toSVG();
    const name = `${e.file}-${mode}.svg`;
    await writeFile(path.join(outDir, name), svg);
    written.add(name);
    console.log(`${name.padEnd(42)} ${(svg.length / 1024).toFixed(1).padStart(7)} KB`);
  }
}
for (const f of await readdir(outDir)) {
  if (f.endsWith('.svg') && !written.has(f)) {
    await rm(path.join(outDir, f));
    console.log(`removed stale ${f}`);
  }
}

// ---------- README ----------
const readmePath = path.join(repoRoot, config.readme?.path ?? 'README.md');
// With readme.imageBase set, cards are linked by absolute URL (needed for the org profile page);
// otherwise by a path relative to the README.
const imageBase = config.readme?.imageBase?.replace(/\/+$/, '');
const rel = (file) =>
  imageBase
    ? `${imageBase}/${file}`
    : path.posix.join(path.relative(path.dirname(readmePath), outDir).split(path.sep).join('/') || '.', file);
// One line per card: whitespace inside <a> would show up as small underlined gaps between cards.
const picture = (e, indent) => {
  const img =
    '<picture>' +
    `<source media="(prefers-color-scheme: dark)" srcset="${rel(`${e.file}-dark.svg`)}">` +
    `<source media="(prefers-color-scheme: light)" srcset="${rel(`${e.file}-light.svg`)}">` +
    `<img src="${rel(`${e.file}-light.svg`)}" width="${e.width}" alt="${esc(e.alt)}">` +
    '</picture>';
  return indent + (e.href ? `<a href="${esc(e.href)}">${img}</a>` : img);
};
const readme =
  '<!-- Generated by profile/render.mjs from profile/config.json. Edit the config, not this file. -->\n\n' +
  rows.map((row) => `<p align="center">\n${row.map((e) => picture(e, '  ')).join('\n')}\n</p>`).join('\n\n') +
  '\n';
await writeFile(readmePath, readme);
console.log(`\n${path.relative(repoRoot, readmePath)} written; ${written.size} cards from ${data.sample ? 'SAMPLE data' : `data fetched ${data.today}`}.`);
