// Fetches public GitHub data for the profile cards and saves it to profile/data/github.json.
// Usage: GITHUB_TOKEN=... node profile/fetch.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log(
    'fetch: GITHUB_TOKEN is not set, so no GitHub data was fetched.\n' +
      '  The cards will render with clearly labelled sample data.\n' +
      '  To use real numbers, run with a token, for example:\n' +
      '    GITHUB_TOKEN=$(gh auth token) node profile/fetch.mjs\n' +
      '  In GitHub Actions the built-in GITHUB_TOKEN is used automatically.'
  );
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors)}`);
  return json.data;
}

const login = config.username;

const base = await gql(
  `query($login: String!) {
    user(login: $login) {
      createdAt
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`,
  { login }
);
const user = base.user;
if (!user) throw new Error(`GitHub user "${login}" not found`);

// Commits across every contribution year (public contributions only).
let commits = 0;
for (const year of user.contributionsCollection.contributionYears) {
  const d = await gql(
    `query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) { contributionsCollection(from: $from, to: $to) { totalCommitContributions } }
    }`,
    { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` }
  );
  commits += d.user.contributionsCollection.totalCommitContributions;
}

// Owned public repositories: count, stars and language sizes (forks excluded).
let repos = [];
let repoCount = 0;
let cursor = null;
do {
  const d = await gql(
    `query($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            name isFork stargazerCount
            languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
              edges { size node { name color } }
            }
          }
        }
      }
    }`,
    { login, cursor }
  );
  const page = d.user.repositories;
  repoCount = page.totalCount;
  repos = repos.concat(page.nodes);
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);

const stars = repos.reduce((sum, r) => sum + r.stargazerCount, 0);
const languageBytes = {};
for (const repo of repos.filter((r) => !r.isFork)) {
  for (const edge of repo.languages.edges) {
    languageBytes[edge.node.name] = (languageBytes[edge.node.name] || 0) + edge.size;
  }
}

const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) =>
  w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))
);

const data = {
  fetchedAt: new Date().toISOString(),
  login,
  stats: {
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repositories: repoCount,
    followers: user.followers.totalCount,
  },
  languages: languageBytes,
  calendar: {
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    days,
  },
};

await mkdir(join(here, 'data'), { recursive: true });
await writeFile(join(here, 'data', 'github.json'), JSON.stringify(data, null, 2));
console.log(
  `fetch: saved profile/data/github.json — ${commits} commits, ${data.stats.pullRequests} PRs, ` +
    `${repoCount} repos, ${days.length} calendar days`
);
