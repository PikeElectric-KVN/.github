// JetBrains Mono, cut down to the characters one card uses and embedded as base64 WOFF2.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const files = {
  400: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};
const cache = {};
const load = (w) => (cache[w] ??= readFile(files[w]));

export const FONT_FAMILY = 'JBM';

/** @param {Record<number, Set<string>>} chars characters used per weight */
export async function fontFaceCss(chars) {
  const rules = [];
  for (const weight of [400, 700]) {
    const set = chars[weight];
    if (!set || set.size === 0) continue;
    const text = [...set].sort().join('') + ' ';
    const woff2 = await subsetFont(await load(weight), text, { targetFormat: 'woff2' });
    rules.push(
      `@font-face{font-family:${FONT_FAMILY};font-weight:${weight};font-style:normal;` +
        `src:url(data:font/woff2;base64,${Buffer.from(woff2).toString('base64')}) format("woff2")}`,
    );
  }
  return rules.join('\n');
}
