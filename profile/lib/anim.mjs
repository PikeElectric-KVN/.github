// CSS-keyframe loops for one card.
//
// Every animated element gets a class whose keyframes encode its own absolute timing inside
// one shared cycle of T seconds:
//
//   hidden ... start -> pops in -> holds (finished card) ... clearAt -> clears -> hidden ... T
//
// Builds ripple because each element has its own start. Clears ripple in the same order, but
// squeezed into `clearSpread` seconds, so the card is finished for most of the cycle.
// The element's own (un-animated) style is always the finished state, so
// `prefers-reduced-motion` only has to switch animations off.

const KINDS = {
  pop: {
    dur: 0.45,
    hidden: 'opacity:0;transform:scale(.2)',
    mid: [0.6, 'opacity:1;transform:scale(1.18)'],
    shown: 'opacity:1;transform:scale(1)',
  },
  fade: { dur: 0.5, hidden: 'opacity:0;transform:translateY(8px)', shown: 'opacity:1;transform:translateY(0)' },
  fadeIn: { dur: 0.45, hidden: 'opacity:0', shown: 'opacity:1' },
  show: { dur: 0.04, hidden: 'opacity:0', shown: 'opacity:1' },
  drop: {
    dur: 0.55,
    hidden: 'opacity:0;transform:translateY(-90px)',
    mid: [0.7, 'opacity:1;transform:translateY(5px)'],
    shown: 'opacity:1;transform:translateY(0)',
  },
  flip: {
    dur: 0.55,
    hidden: 'opacity:0;transform:scaleX(0)',
    mid: [0.6, 'opacity:1;transform:scaleX(1.08)'],
    shown: 'opacity:1;transform:scaleX(1)',
  },
  growY: { dur: 1, hidden: 'transform:scaleY(0)', shown: 'transform:scaleY(1)', origin: 'ot', ease: 'linear' },
  growX: { dur: 1, hidden: 'transform:scaleX(0)', shown: 'transform:scaleX(1)', origin: 'ol', ease: 'linear' },
};

const EASE = 'cubic-bezier(.25,.8,.35,1)';
const STEP = 0.05; // start times are rounded to this, which keeps the number of keyframes small

const pct = (t, T) => `${Math.round((t / T) * 10000) / 100}%`;

export class Anim {
  /** @param {{cycle:number, clearSpread?:number, out?:number, tail?:number}} o */
  constructor({ cycle, clearSpread = 0.7, out = 0.35, tail = 0.45 }) {
    this.T = cycle;
    this.clearSpread = clearSpread;
    this.out = out;
    this.clearAt = cycle - tail - out - clearSpread;
    this.items = new Map();
    this.maxStart = 0;
    this.count = 0;
  }

  /** Class string for an element that animates with `kind`, starting at `start` seconds. */
  cls(kind, start, dur) {
    const k = KINDS[kind];
    if (!k) throw new Error(`Unknown animation kind ${kind}`);
    const s = Math.max(0, Math.round(start / STEP) * STEP);
    const d = dur ?? k.dur;
    const key = `${kind}|${s.toFixed(2)}|${d.toFixed(2)}`;
    if (!this.items.has(key)) {
      this.items.set(key, { id: `a${this.items.size.toString(36)}`, kind, s, d });
      this.maxStart = Math.max(this.maxStart, s);
    }
    this.count++;
    const { id } = this.items.get(key);
    return `x ${id}${k.origin ? ' ' + k.origin : ''}`;
  }

  /** A highlight that slides `dx` px across, once per cycle. Invisible at rest. */
  sweep(start, dur, dx) {
    const key = `sweep|${start}|${dur}|${dx}`;
    if (!this.items.has(key)) this.items.set(key, { id: `s${this.items.size.toString(36)}`, kind: 'sweep', s: start, d: dur, dx });
    return this.items.get(key).id;
  }

  /** Blinking text cursor: a second loop nested inside an element that builds normally. */
  blink() {
    this.items.set('blink', { id: 'bl', kind: 'blink' });
    return 'bl';
  }

  css() {
    const { T } = this;
    if (this.clearAt < this.maxStart + 1) throw new Error(`Cycle ${T}s is too short for a build that ends at ${this.maxStart}s`);
    const rules = [
      '.x{transform-box:fill-box;transform-origin:50% 50%}',
      '.ot{transform-origin:50% 0}',
      '.ol{transform-origin:0 50%}',
    ];
    for (const it of this.items.values()) {
      if (it.kind === 'sweep') {
        const a = (t) => pct(t, T);
        rules.push(
          `@keyframes ${it.id}{0%,${a(it.s)}{opacity:0;transform:translateX(0)}${a(it.s + 0.3)},${a(it.s + it.d - 0.3)}{opacity:1}` +
            `${a(it.s + it.d)},100%{opacity:0;transform:translateX(${it.dx}px)}}` +
            `.${it.id}{animation:${it.id} ${T}s linear infinite}`,
        );
        continue;
      }
      if (it.kind === 'blink') {
        rules.push('@keyframes bl{0%,50%{opacity:1}50.01%,100%{opacity:0}}.bl{animation:bl 1.1s step-end infinite}');
        continue;
      }
      const k = KINDS[it.kind];
      const c = this.clearAt + (this.maxStart ? (it.s / this.maxStart) * this.clearSpread : 0);
      if (it.s + it.d > c) throw new Error(`An element still builds at ${it.s + it.d}s but clears at ${c}s; lengthen the cycle`);
      const frames = [[0, k.hidden]];
      if (it.s > 0) frames.push([it.s, k.hidden]);
      if (k.mid) frames.push([it.s + it.d * k.mid[0], k.mid[1]]);
      frames.push([it.s + it.d, k.shown], [c, k.shown], [c + this.out, k.hidden], [T, k.hidden]);
      // merge consecutive frames that share a style: "0%,12%{...}"
      let body = '';
      for (let i = 0; i < frames.length; ) {
        const style = frames[i][1];
        const stops = [];
        while (i < frames.length && frames[i][1] === style) stops.push(pct(frames[i++][0], T));
        body += `${[...new Set(stops)].join(',')}{${style}}`;
      }
      rules.push(`@keyframes ${it.id}{${body}}.${it.id}{animation:${it.id} ${T}s ${k.ease ?? EASE} infinite}`);
    }
    rules.push('@media (prefers-reduced-motion:reduce){*{animation:none!important}}');
    return rules.join('\n');
  }
}
