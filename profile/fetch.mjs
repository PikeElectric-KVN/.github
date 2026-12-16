#!/usr/bin/env node
// Reads public GitHub data with the GraphQL API and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN (in Actions the built-in token is enough). Without one it prints a message
// and exits without an error, and render.mjs falls back to labelled sample data.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = path.join(here, 'data', 'github.json');
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const { username, organization } = config.github;
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set, so nothing was fetched. render.mjs will use sample data.');
  process.exit(0);
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

async function gql(query, variables = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
      body: JSON.stringify({ query, variables }),
    });
    if (res.status >= 500 && attempt < 3) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.errors) {
      const msg = body.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
      throw new Error(`GitHub GraphQL: ${msg}`);
    }
    return body.data;
  }
}

// ---------- the user: profile counts, contribution years and the last-year calendar ----------
const base = await gql(
  `query($login:String!){
    user(login:$login){
      login name createdAt
      followers{totalCount}
      pullRequests{totalCount}
      issues{totalCount}
      contributionsCollection{
        contributionYears
        contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel } } }
      }
    }
  }`,
  { login: username },
);
const user = base.user;
if (!user) throw new Error(`GitHub user "${username}" not found`);
const cc = user.contributionsCollection;

// ---------- every contribution year: commit totals and daily counts (for all-time streaks) ----------
const now = new Date();
const years = {};
const yearList = [...cc.contributionYears].sort();
for (let i = 0; i < yearList.length; i += 5) {
  const chunk = yearList.slice(i, i + 5);
  const fields = chunk
    .map((y) => {
      const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
      return `y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${to}"){
        totalCommitContributions
        contributionCalendar{ weeks{ contributionDays{ date contributionCount } } }
      }`;
    })
    .join('\n');
  const d = await gql(`query($login:String!){ user(login:$login){ ${fields} } }`, { login: username });
  for (const y of chunk) {
    const c = d.user[`y${y}`];
    years[y] = {
      commits: c.totalCommitContributions,
      days: c.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((x) => ({ date: x.date, count: x.contributionCount }))),
    };
  }
}

// ---------- public, non-fork repositories of the user and of the organisation ----------
const REPO_FIELDS = `pageInfo{hasNextPage endCursor}
  nodes{ nameWithOwner stargazerCount primaryLanguage{name color}
    languages(first:20, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name color } } } }`;

async function repos(kind, login) {
  const out = [];
  let cursor = null;
  do {
    const args = `first:100, after:$cursor, privacy:PUBLIC, isFork:false${kind === 'user' ? ', ownerAffiliations:OWNER' : ''}`;
    const d = await gql(
      `query($login:String!, $cursor:String){ ${kind}(login:$login){ repositories(${args}){ ${REPO_FIELDS} } } }`,
      { login, cursor },
    );
    const conn = d[kind]?.repositories;
    if (!conn) break;
    out.push(...conn.nodes);
    cursor = conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null;
  } while (cursor);
  return out;
}

const all = [...(await repos('user', username))];
if (organization) {
  try {
    all.push(...(await repos('organization', organization)));
  } catch (e) {
    console.warn(`Could not read organization "${organization}": ${e.message}`);
  }
}
const seen = new Set();
const repoList = all
  .filter((r) => !seen.has(r.nameWithOwner) && seen.add(r.nameWithOwner))
  .map((r) => ({
    nameWithOwner: r.nameWithOwner,
    stars: r.stargazerCount,
    primaryLanguage: r.primaryLanguage,
    languages: r.languages.edges.map((e) => ({ name: e.node.name, color: e.node.color, size: e.size })),
  }))
  .sort((a, b) => (a.nameWithOwner < b.nameWithOwner ? -1 : 1));

const out = {
  fetchedAt: now.toISOString(),
  login: user.login,
  organization: organization ?? null,
  user: {
    name: user.name,
    createdAt: user.createdAt,
    followers: user.followers.totalCount,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
  },
  commits: Object.values(years).reduce((s, y) => s + y.commits, 0),
  calendar: {
    totalContributions: cc.contributionCalendar.totalContributions,
    weeks: cc.contributionCalendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 })),
    ),
  },
  years,
  repos: repoList,
};

await mkdir(path.dirname(outFile), { recursive: true });
await writeFile(outFile, JSON.stringify(out, null, 2) + '\n');
console.log(
  `Saved ${path.relative(process.cwd(), outFile)}: ${out.calendar.totalContributions} contributions in the last year, ` +
    `${out.commits} commits, ${repoList.length} public repos, ${yearList.length} contribution year(s).`,
);
