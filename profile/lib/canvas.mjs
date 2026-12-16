// One SVG card: collects shapes, text (and the characters it uses), defs and animations,
// then assembles a self-contained document: no scripts, no external files.
import { Anim } from './anim.mjs';
import { FONT_FAMILY, fontFaceCss } from './fonts.mjs';
import { esc, n2, textW } from './util.mjs';

export class Card {
  /**
   * @param {{id:string, width:number, height:number, theme:object, cycle:number, title:string, desc:string}} o
   */
  constructor({ id, width, height, theme, cycle, title, desc }) {
    Object.assign(this, { id, width, height, theme, title, desc });
    this.anim = new Anim({ cycle });
    this.parts = [];
    this.defs = [];
    this.chars = { 400: new Set(), 700: new Set() };
  }

  /** Animation class for an element: see anim.mjs for the kinds. */
  a(kind, start, dur) {
    return this.anim.cls(kind, start, dur);
  }

  add(...markup) {
    this.parts.push(...markup);
    return this;
  }

  def(markup) {
    this.defs.push(markup);
  }

  text(x, y, str, { size = 14, weight = 400, fill = this.theme.text, anchor, cls, opacity, ls } = {}) {
    for (const ch of String(str)) this.chars[weight].add(ch);
    return (
      `<text x="${n2(x)}" y="${n2(y)}" font-size="${size}"` +
      (weight !== 400 ? ` font-weight="${weight}"` : '') +
      ` fill="${fill}"` +
      (anchor ? ` text-anchor="${anchor}"` : '') +
      (ls ? ` letter-spacing="${ls}"` : '') +
      (opacity != null ? ` opacity="${opacity}"` : '') +
      (cls ? ` class="${cls}"` : '') +
      `>${esc(str)}</text>`
    );
  }

  rect(x, y, w, h, { fill, rx, cls, stroke, sw = 1, dash, opacity, extra = '' } = {}) {
    return (
      `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"` +
      (rx ? ` rx="${n2(rx)}"` : '') +
      (fill ? ` fill="${fill}"` : '') +
      (stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : '') +
      (dash ? ` stroke-dasharray="${dash}"` : '') +
      (opacity != null ? ` opacity="${opacity}"` : '') +
      (cls ? ` class="${cls}"` : '') +
      extra +
      '/>'
    );
  }

  group(inner, cls) {
    return `<g${cls ? ` class="${cls}"` : ''}>${Array.isArray(inner) ? inner.join('') : inner}</g>`;
  }

  /** Section title: a 2x2 square mark, bold name, muted comment. Returns the x where the comment ends. */
  heading(x, y, title, comment, start = 0) {
    const t = this.theme;
    const s = 7;
    const colors = [t.ink[6], t.ink[4], t.ink[3], t.ink[5]];
    [0, 1, 2, 3].forEach((i) => {
      const cx = x + (i % 2) * (s + 2);
      const cy = y - 15 + Math.floor(i / 2) * (s + 2);
      this.add(this.rect(cx, cy, s, s, { rx: 1.5, fill: colors[i], cls: this.a('pop', start + i * 0.06) }));
    });
    this.add(this.text(x + 26, y, title, { size: 20, weight: 700, cls: this.a('fade', start + 0.1) }));
    if (comment) {
      const cx = x + 26 + textW(title, 20) + 14;
      this.add(this.text(cx, y, comment, { size: 14, fill: t.muted, cls: this.a('fade', start + 0.2) }));
      return cx + textW(comment, 14);
    }
    return x + 26 + textW(title, 20);
  }

  /** Small dashed "Sample data" label in the top-right corner. */
  sampleBadge(y = 18) {
    const label = 'Sample data';
    const w = textW(label, 12) + 18;
    const x = this.width - 22 - w;
    this.add(
      this.rect(x, y, w, 22, { rx: 4, fill: this.theme.card, stroke: this.theme.muted, dash: '3 3' }),
      this.text(x + w / 2, y + 15, label, { size: 12, fill: this.theme.muted, anchor: 'middle' }),
    );
  }

  async toSVG() {
    const { width: W, height: H, theme: t } = this;
    const fonts = await fontFaceCss(this.chars);
    const css = [
      fonts,
      `text{font-family:${FONT_FAMILY},ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre}`,
      this.anim.css(),
    ]
      .filter(Boolean)
      .join('\n');
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">\n` +
      `<title id="title">${esc(this.title)}</title>\n<desc id="desc">${esc(this.desc)}</desc>\n` +
      `<style>\n${css}\n</style>\n` +
      (this.defs.length ? `<defs>${this.defs.join('')}</defs>\n` : '') +
      this.rect(0.5, 0.5, W - 1, H - 1, { rx: 14, fill: t.card, stroke: t.border }) +
      '\n' +
      this.parts.join('\n') +
      '\n</svg>\n'
    );
  }
}
