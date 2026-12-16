#!/usr/bin/env node
// Checks the rendered cards and README against GitHub's rules for README images.
// Exit code 1 if anything fails. PNG snapshots of each card's finished state go to profile/data/snapshots/.
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');
const cardsDir = path.join(here, 'cards');
const snapDir = path.join(here, 'data', 'snapshots');
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const readmePath = path.join(repoRoot, config.readme?.path ?? 'README.md');
const imageBase = config.readme?.imageBase?.replace(/\/+$/, '');

const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });

await mkdir(snapDir, { recursive: true });
const files = (await readdir(cardsDir)).filter((f) => f.endsWith('.svg')).sort();
if (!files.length) fail('profile/cards', 'no SVG files; run render.mjs first');

for (const f of files) {
  const text = await readFile(path.join(cardsDir, f), 'utf8');
  const valid = XMLValidator.validate(text);
  if (valid !== true) {
    fail(f, `invalid XML: ${valid.err.msg} (line ${valid.err.line})`);
    continue;
  }
  const svg = parser.parse(text).svg;
  if (!svg) fail(f, 'root element is not <svg>');
  else {
    if (svg.xmlns !== 'http://www.w3.org/2000/svg') fail(f, 'missing SVG namespace');
    for (const a of ['width', 'height', 'viewBox']) if (!svg[a]) fail(f, `missing ${a}`);
    if (!svg.title) fail(f, 'missing <title>');
  }
  // GitHub shows README SVGs as images: no scripts, no interaction, nothing loaded from outside.
  if (/<script/i.test(text)) fail(f, 'contains <script>');
  if (/<foreignObject/i.test(text)) fail(f, 'contains <foreignObject>');
  if (/\son[a-z]+\s*=/i.test(text)) fail(f, 'contains an event handler attribute');
  if (/:hover/.test(text)) fail(f, 'uses :hover');
  if (/<a[\s>]/.test(text)) fail(f, 'contains a link');
  if (/(?:href|src)\s*=\s*"(?!#|data:)/i.test(text)) fail(f, 'references an outside file');
  if (/url\(\s*["']?(?!#|data:)/i.test(text)) fail(f, 'CSS url() points outside the file');
  if (/@import/i.test(text)) fail(f, 'uses @import');
  if (/<text/.test(text) && !/@font-face\{font-family:JBM[^}]*data:font\/woff2;base64,/.test(text))
    fail(f, 'text without the embedded JetBrains Mono');
  if (!/@keyframes/.test(text)) fail(f, 'no CSS keyframes');
  if (!/@media \(prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}\}/.test(text))
    fail(f, 'no prefers-reduced-motion rule');
  if (text.length > 1024 * 1024) fail(f, `too large (${(text.length / 1024).toFixed(0)} KB)`);
  if (f.endsWith('-light.svg') && !files.includes(f.replace('-light.svg', '-dark.svg'))) fail(f, 'no dark twin');
  if (f.endsWith('-dark.svg') && !files.includes(f.replace('-dark.svg', '-light.svg'))) fail(f, 'no light twin');

  // Rasterise (librsvg ignores animation, so this is the resting, finished state).
  try {
    await sharp(Buffer.from(text)).png().toFile(path.join(snapDir, f.replace('.svg', '.png')));
  } catch (e) {
    fail(f, `does not rasterise: ${e.message}`);
  }
}

// README: every image exists, has alt text and a light/dark <picture>.
const readme = existsSync(readmePath) ? await readFile(readmePath, 'utf8') : '';
if (!readme) fail('README', `${path.relative(repoRoot, readmePath)} missing`);
const pictures = readme.match(/<picture>[\s\S]*?<\/picture>/g) ?? [];
if (!pictures.length) fail('README', 'no <picture> elements');
for (const pic of pictures) {
  const img = pic.match(/<img [^>]*>/)?.[0] ?? '';
  const alt = img.match(/alt="([^"]*)"/)?.[1];
  const src = img.match(/src="([^"]*)"/)?.[1];
  if (!alt) fail('README', `image without alt text: ${src}`);
  if (!/media="\(prefers-color-scheme: dark\)"/.test(pic)) fail('README', `no dark source for ${src}`);
  if (!/width="(100|49|23)%"/.test(img)) fail('README', `unexpected width on ${src}`);
  for (const ref of [...pic.matchAll(/(?:srcset|src)="([^"]+)"/g)].map((m) => m[1])) {
    // Absolute links under readme.imageBase point at this repo's own cards once pushed.
    let local;
    if (imageBase && ref.startsWith(imageBase + '/')) local = path.join(cardsDir, ref.slice(imageBase.length + 1));
    else if (/^[a-z]+:/i.test(ref)) {
      fail('README', `image from outside this repo: ${ref}`);
      continue;
    } else local = path.resolve(path.dirname(readmePath), ref);
    if (!existsSync(local)) fail('README', `missing file ${ref}`);
  }
}

console.log(`Checked ${files.length} SVG files and ${pictures.length} README images.`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ` + problems.join('\n- '));
  process.exit(1);
}
console.log('All good. Snapshots of the finished cards: ' + path.relative(repoRoot, snapDir));
