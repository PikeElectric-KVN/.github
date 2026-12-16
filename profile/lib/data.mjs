// Loads profile/data/github.json (written by fetch.mjs) and derives what the cards show.
// With no fetched file it falls back to clearly-labelled sample data: numbers are never invented
// for a card that claims to be real.
import { readFile } from 'node:fs/promises';
import { addDays, rng } from './util.mjs';

const dayIndex = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / 86400000);

export async function loadData(file) {
  let raw = null;
  try {
    raw = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    raw = null;
  }
  if (raw) return { ...derive(raw), sample: false };
  return { ...derive(sampleRaw(new Date().toISOString())), sample: true };
}

function derive(raw) {
  const today = raw.fetchedAt.slice(0, 10);
  const weeks = raw.calendar.weeks.map((w) => w.map((d) => ({ date: d.date, count: d.count, level: d.level })));

  // Every known day, all years; the last-year calendar is the freshest copy so it wins.
  const byDate = new Map();
  for (const y of Object.values(raw.years ?? {})) for (const d of y.days) byDate.set(d.date, d.count);
  for (const w of weeks) for (const d of w) byDate.set(d.date, d.count);
  const days = [...byDate]
    .filter(([date]) => date <= today)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, count }));
  const count = (date) => byDate.get(date) ?? 0;

  const total = days.reduce((s, d) => s + d.count, 0);
  const first = days.find((d) => d.count > 0)?.date ?? null;

  let longest = { len: 0, start: null, end: null };
  let run = null;
  for (const d of days) {
    if (d.count <= 0) {
      run = null;
      continue;
    }
    if (run && dayIndex(d.date) - dayIndex(run.end) === 1) {
      run.end = d.date;
      run.len++;
    } else run = { start: d.date, end: d.date, len: 1 };
    if (run.len > longest.len) longest = { ...run };
  }

  // Today still counts as "in progress": a streak that ended yesterday is still current.
  let current = { len: 0, start: null, end: null };
  const end = count(today) > 0 ? today : addDays(today, -1);
  if (count(end) > 0) {
    let start = end;
    while (count(addDays(start, -1)) > 0) start = addDays(start, -1);
    current = { start, end, len: dayIndex(end) - dayIndex(start) + 1 };
  }

  const langs = new Map();
  for (const repo of raw.repos)
    for (const l of repo.languages) {
      const e = langs.get(l.name) ?? { name: l.name, color: l.color, size: 0 };
      e.size += l.size;
      langs.set(l.name, e);
    }
  const languages = [...langs.values()].sort((a, b) => b.size - a.size || (a.name < b.name ? -1 : 1));

  return {
    today,
    login: raw.login,
    weeks,
    yearTotal: raw.calendar.totalContributions,
    totals: {
      commits: raw.commits,
      prs: raw.user.pullRequests,
      issues: raw.user.issues,
      stars: raw.repos.reduce((s, r) => s + r.stars, 0),
      repos: raw.repos.length,
      followers: raw.user.followers,
    },
    languages,
    contributions: { total, first, current, longest },
    repos: new Map(raw.repos.map((r) => [r.nameWithOwner.toLowerCase(), r])),
  };
}

/** Plausible, deterministic stand-in data. Every card that shows it carries a "Sample data" label. */
function sampleRaw(nowIso) {
  const r = rng('sample-data');
  const today = nowIso.slice(0, 10);
  const dow = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
  const start = addDays(today, -(52 * 7 + dow(today)));
  const days = [];
  for (let d = start; d <= today; d = addDays(d, 1)) {
    const weekend = dow(d) === 0 || dow(d) === 6;
    const active = r() < (weekend ? 0.3 : 0.7);
    days.push({ date: d, count: active ? 1 + Math.floor(r() ** 2 * 12) : 0 });
  }
  const nonzero = days.map((d) => d.count).filter(Boolean).sort((a, b) => a - b);
  const q = (p) => nonzero[Math.floor(p * (nonzero.length - 1))];
  const level = (c) => (c === 0 ? 0 : c <= q(0.25) ? 1 : c <= q(0.5) ? 2 : c <= q(0.75) ? 3 : 4);
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7).map((d) => ({ ...d, level: level(d.count) })));
  const years = {};
  for (const d of days) (years[d.date.slice(0, 4)] ??= { commits: 0, days: [] }).days.push(d);
  const yearTotal = days.reduce((s, d) => s + d.count, 0);
  return {
    fetchedAt: nowIso,
    login: 'sample',
    user: { name: 'Sample', followers: 12, pullRequests: 48, issues: 21 },
    commits: Math.round(yearTotal * 0.7),
    calendar: { totalContributions: yearTotal, weeks },
    years,
    repos: [
      { nameWithOwner: 'sample/a', stars: 9, languages: [{ name: 'Bicep', color: '#519aba', size: 182000 }, { name: 'PowerShell', color: '#012456', size: 41000 }] },
      { nameWithOwner: 'sample/b', stars: 5, languages: [{ name: 'Bicep', color: '#519aba', size: 96000 }, { name: 'HCL', color: '#844FBA', size: 38000 }] },
      { nameWithOwner: 'sample/c', stars: 3, languages: [{ name: 'Python', color: '#3572A5', size: 27000 }, { name: 'Shell', color: '#89e051', size: 9000 }] },
      { nameWithOwner: 'sample/d', stars: 1, languages: [{ name: 'Dockerfile', color: '#384d54', size: 3000 }] },
    ],
  };
}
