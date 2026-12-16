// Turns the colours in config.json into everything the cards draw with.
import { mix, ramp } from './util.mjs';

/**
 * `sq`   the five contribution-graph squares, empty -> full.
 * `ink`  seven shades of the accent ordered by "amount of ink": in light mode pale -> deep,
 *        in dark mode dim -> bright. Index 6 always stands out most from the card, so the
 *        avatar and charts read the same way in both modes.
 */
export function makeTheme(t, mode) {
  const sq = t.squares;
  const strong = mix(sq[4], t.text, mode === 'light' ? 0.45 : 0.55);
  const ink = ramp([sq[1], sq[2], sq[3], sq[4], strong], 7);
  return {
    mode,
    card: t.card,
    border: t.border,
    text: t.text,
    muted: t.secondaryText,
    sq,
    ink,
    strong,
    // Accent for text and logos: a touch darker in light mode so it stays readable on the card.
    accent: mode === 'light' ? mix(sq[4], t.text, 0.28) : sq[4],
    glow: mode === 'light' ? '#FFFFFF' : '#E0FBFF',
  };
}
