// Loads fetched GitHub data, or builds clearly labelled sample data when none was fetched.
import { readFile } from 'node:fs/promises';
import { rng } from './svg.mjs';

export async function loadData(path) {
  try {
    const data = JSON.parse(await readFile(path, 'utf8'));
    return { ...data, sample: false };
  } catch {
    return sampleData();
  }
}

// Sample data, used only when nothing was fetched. Every card that shows it says "Sample data".
function sampleData() {
  const rand = rng('sample-data');
  const days = [];
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const r = rand();
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const count = r < (weekend ? 0.55 : 0.25) ? 0 : Math.floor(rand() * (weekend ? 4 : 12));
    days.push({ date: d.toISOString().slice(0, 10), count });
  }
  return {
    sample: true,
    stats: { commits: 1240, pullRequests: 86, issues: 24, stars: 12, repositories: 18, followers: 30 },
    languages: { TypeScript: 62000, JavaScript: 21000, CSS: 9000, HTML: 5000, Shell: 2000 },
    calendar: { total: days.reduce((s, d) => s + d.count, 0), days },
  };
}

// Percentages that add to exactly 100 squares (largest remainder), top 5 plus "Other".
export function languageSquares(languages) {
  const entries = Object.entries(languages || {}).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  if (!total) return [];
  let top = entries.slice(0, 5);
  const rest = entries.slice(5).reduce((s, [, v]) => s + v, 0);
  if (rest > 0) top.push(['Other', rest]);
  const raw = top.map(([name, v]) => ({ name, exact: (v / total) * 100 }));
  raw.forEach((r) => (r.squares = Math.floor(r.exact)));
  let left = 100 - raw.reduce((s, r) => s + r.squares, 0);
  [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach((r) => {
    if (left > 0) {
      r.squares++;
      left--;
    }
  });
  return raw.filter((r) => r.squares > 0);
}

// Contribution level 0-4 per day, from quartiles of the non-zero days (like GitHub's graph).
export function calendarLevels(days) {
  const counts = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = [0.25, 0.5, 0.75].map((p) => counts[Math.floor(counts.length * p)] ?? 1);
  return days.map((d) => (d.count === 0 ? 0 : d.count <= q[0] ? 1 : d.count <= q[1] ? 2 : d.count <= q[2] ? 3 : 4));
}

// Streaks within the calendar. The current streak may start yesterday if today has no contributions yet.
export function streaks(days) {
  let longest = { length: 0, start: null, end: null, startIndex: -1 };
  let run = 0;
  days.forEach((d, i) => {
    if (d.count > 0) {
      run++;
      if (run > longest.length)
        longest = { length: run, start: days[i - run + 1].date, end: d.date, startIndex: i - run + 1 };
    } else run = 0;
  });
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let end = i;
  while (i >= 0 && days[i].count > 0) i--;
  const current =
    end >= 0 && end > i ? { length: end - i, start: days[i + 1].date, end: days[end].date } : { length: 0 };
  return { longest, current };
}

export function formatDate(iso, withYear = true) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00Z');
  const opts = { month: 'short', day: 'numeric', timeZone: 'UTC' };
  if (withYear) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts);
}

export function formatNumber(n) {
  return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : n.toLocaleString('en-US');
}
