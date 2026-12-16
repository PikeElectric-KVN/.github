// Logos: simple-icons first; if it has no logo for a name, a simple line icon drawn here.
import * as simpleIcons from 'simple-icons';

const bySlug = new Map(
  Object.values(simpleIcons)
    .filter((i) => i && typeof i === 'object' && i.slug && i.path)
    .map((i) => [i.slug, i]),
);

// Plain 24x24 line drawings (stroke only), used where simple-icons has no logo.
const LINE = {
  azure: 'M7 19h10.5a4.5 4.5 0 0 0 .3-8.99A6 6 0 0 0 6.2 11.1 4 4 0 0 0 7 19z',
  bicep:
    'M9 4c-2 0-3 1-3 3v2.5C6 11 5 12 4 12c1 0 2 1 2 2.5V17c0 2 1 3 3 3M15 4c2 0 3 1 3 3v2.5c0 1.5 1 2.5 2 2.5-1 0-2 1-2 2.5V17c0 2-1 3-3 3M10.5 12h3',
  azuredevops:
    'M3.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6 8.5V12a6 6 0 0 0 6 6h3.5M18 15.5V12a6 6 0 0 0-6-6H8.5',
  azurecli: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM7 9.5l3 2.5-3 2.5M12.5 15H17',
  powershell: 'M6.5 5H21l-3.5 14H3zM8.5 9l3.5 3-4.5 3M12.5 15h3.5',
  entraid:
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM6.8 11a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M5.8 16.5c.7-1.3 1.9-2 3.2-2s2.5.7 3.2 2M14.5 10h3.5M14.5 13.5h3.5',
  azuremonitor: 'M3 12h4l2.5-6 5 12 2.5-6H21',
  linkedin:
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 10.5V17M8 7.3v.2M12 17v-6.5M12 13.5c0-1.7 1.2-3 2.8-3s2.7 1.3 2.7 3V17',
  email: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3.5 6.5l8.5 6.5 8.5-6.5',
  generic: 'M5 5h14v14H5zM9 9h6v6H9z',
};

/** @returns {{kind:'fill'|'line', d:string, source:string}} */
export function getIcon(name) {
  const si = bySlug.get(name);
  if (si) return { kind: 'fill', d: si.path, source: `simple-icons:${si.slug}` };
  if (LINE[name]) return { kind: 'line', d: LINE[name], source: `line:${name}` };
  return { kind: 'line', d: LINE.generic, source: 'line:generic' };
}

/** Icon markup at (x, y), `size` px square. Never put an animation class on this element: it uses a transform. */
export function iconSvg(name, x, y, size, color) {
  const icon = getIcon(name);
  const s = size / 24;
  const tf = `translate(${x} ${y}) scale(${Math.round(s * 1000) / 1000})`;
  return icon.kind === 'fill'
    ? `<path transform="${tf}" fill="${color}" d="${icon.d}"/>`
    : `<path transform="${tf}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${icon.d}"/>`;
}
