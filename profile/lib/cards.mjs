// Every card of the profile. Each builder returns { svg, alt } for one theme.
import { createHash } from 'node:crypto';
import { GRID } from './avatar.mjs';
import { calendarLevels, formatDate, formatNumber, languageSquares, streaks } from './data.mjs';
import { icon } from './icons.mjs';
import { pixelText } from './pixelfont.mjs';
import { cardTitle, Delays, esc, rng, round, sampleBadge, svgDoc, textWidth, wrap } from './svg.mjs';

const r2 = round;
const sq = (x, y, s, fill, cls = '', rx = s * 0.22) =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(s)}" height="${r2(s)}" rx="${r2(rx)}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`;
const text = (x, y, size, str, attrs = '') =>
  `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}"${attrs ? ' ' + attrs : ''}>${esc(str)}</text>`;
const upRightArrow = (x, y, color) =>
  `<path d="M${x} ${y + 12}L${x + 12} ${y}M${x + 3} ${y}H${x + 12}V${y + 9}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

// 1. Header ----------------------------------------------------------------------------------------
export async function header(theme, { config, avatar }) {
  const W = 1280;
  const H = 420;
  const D = new Delays();
  const rand = rng(config.username + theme.name);
  let b = '';

  // Photo (or initials) mosaic, 40x40.
  const pitch = 8.5;
  const size = 7;
  const ox = 46;
  const oy = 40;
  b += `<g>`;
  avatar.levels.forEach((lv, i) => {
    const x = i % GRID;
    const y = Math.floor(i / GRID);
    let fill;
    if (lv < 0) fill = theme.squares[0];
    else if (avatar.kind === 'initials') fill = theme.accent;
    else fill = theme.name === 'light' ? theme.photo[6 - lv] : theme.photo[lv];
    const delay = (x + y) * 0.024 + Math.sin(x * 0.55 + y * 0.35) * 0.06 + 0.06;
    b += sq(ox + x * pitch, oy + y * pitch, size, fill, `a pop ${D.cls(delay)}`, 1.6);
  });
  b += `</g>`;

  // Name: a contribution graph that resolves into a 5x7 pixel name.
  const name = pixelText(config.name);
  const pad = 1;
  const cols = name.width + pad * 2;
  const rows = 9;
  const areaX = 438;
  const areaW = W - areaX - 48;
  const np = Math.min(18, areaW / cols);
  const ns = np * 0.8;
  const gx = areaX;
  const gy = 66;
  let grid = '';
  let graph = '';
  let lit = '';
  let clip = '';
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const px = gx + x * np;
      const py = gy + y * np;
      const on = name.on.has(`${x - pad},${y - 1}`);
      grid += sq(px, py, ns, theme.squares[0]);
      const r = rand();
      const level = r < 0.3 ? 0 : r < 0.55 ? 1 : r < 0.75 ? 2 : r < 0.92 ? 3 : 4;
      if (level > 0) graph += sq(px, py, ns, theme.squares[level], `a gph ${D.cls(x * 0.022 + rand() * 0.12)}`);
      if (on) {
        lit += sq(px, py, ns, theme.squares[rand() < 0.22 ? 4 : 3], `a nm ${D.cls(x * 0.03 + y * 0.012)}`);
        clip += sq(px, py, ns);
      }
    }
  }
  const gridW = cols * np;
  const gridH = rows * np;
  b += `<defs><clipPath id="nc">${clip}</clipPath>`;
  b += `<linearGradient id="sg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${theme.sweep}" stop-opacity="0"/><stop offset=".5" stop-color="${theme.sweep}" stop-opacity=".6"/><stop offset="1" stop-color="${theme.sweep}" stop-opacity="0"/></linearGradient></defs>`;
  b += `<g>${grid}</g><g>${graph}</g><g>${lit}</g>`;
  b += `<g clip-path="url(#nc)"><rect x="${r2(gx - 220)}" y="${gy}" width="220" height="${r2(gridH)}" fill="url(#sg)" class="a sw"/></g>`;

  // Role, location, handle.
  b += text(areaX, gy - 18, 14, `~/${config.username} $ whoami`, `class="s a fade ${D.cls(0.1)}"`);
  const roleSize = 21;
  const roleLines = wrap(config.role, Math.floor(areaW / (roleSize * 0.6)));
  let ty = gy + gridH + 46;
  roleLines.forEach((line, i) => {
    b += text(areaX, ty, roleSize, line, `class="a fade ${D.cls(0.5 + i * 0.15)}"`);
    ty += 31;
  });
  ty += 14;
  b += `<g class="a fade ${D.cls(0.9)}">${sq(areaX, ty - 13, 14, theme.accent, '', 3)}${text(areaX + 24, ty, 16, config.location)}`;
  if (config.website) {
    const host = config.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
    b += text(areaX + 24 + textWidth(config.location + '  ', 16), ty, 16, `· ${host}`, 'class="s"');
  }
  b += `</g>`;

  // Contribution legend, bottom right.
  const ly = H - 46;
  let lx = W - 48;
  let legend = text(lx, ly + 11, 13, 'more', 'class="s" text-anchor="end"');
  lx -= textWidth('more', 13) + 10 + 5 * 16;
  theme.squares.forEach((c, i) => (legend += sq(lx + i * 16, ly, 12, c, '', 2.5)));
  legend += text(lx - 8, ly + 11, 13, 'less', 'class="s" text-anchor="end"');
  b += `<g class="a fade ${D.cls(1.1)}">${legend}</g>`;
  b += text(areaX, ly + 11, 13, `github.com/${config.username}`, `class="s a fade ${D.cls(1.0)}"`);

  const css = `
.gph{opacity:0;animation-name:gph}
@keyframes gph{0%{opacity:0;transform:scale(.2)}3%{opacity:1;transform:scale(1.15)}5%{opacity:1;transform:scale(1)}15%{opacity:1;transform:scale(1)}20%,100%{opacity:0;transform:scale(.5)}}
.nm{animation-name:nm}
@keyframes nm{0%,16%{opacity:0;transform:scale(.2)}19.5%{opacity:1;transform:scale(1.22)}22%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}93%,100%{opacity:0;transform:scale(.2)}}
.sw{transform:translateX(0);opacity:0;animation-name:sw;animation-timing-function:ease-in-out}
@keyframes sw{0%,26%{transform:translateX(0);opacity:1}40%{transform:translateX(${r2(gridW + 220)}px);opacity:1}41%,100%{transform:translateX(${r2(gridW + 220)}px);opacity:0}}`;

  const desc = `${config.name}. ${config.role}. Based in ${config.location}.`;
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: `${config.name} — profile header`, desc, body: b, delays: D, css }),
    alt: `${config.name}: ${config.role}, based in ${config.location}`,
  };
}

// 2. About (git log) ---------------------------------------------------------------------------------
export function shortHash(message) {
  return createHash('sha1').update(message).digest('hex').slice(0, 7);
}

export async function about(theme, { config }) {
  const W = 1280;
  const D = new Delays();
  const fs = 17;
  const cw = fs * 0.6;
  const gxX = 64;
  const msgX = 96;
  const lineGap = 26;
  const rowGap = 48;
  let b = '';

  // Window chrome.
  [2, 3, 4].forEach((lv, i) => (b += sq(28 + i * 22, 22, 13, theme.squares[lv], '', 3)));
  b += text(W / 2, 34, 13, `${config.username} — git log --graph`, 'class="s" text-anchor="middle"');
  b += `<path d="M1 56H${W - 1}" stroke="${theme.border}"/>`;
  b += `<g class="a fade ${D.cls(0)}">${text(48, 96, 15, '$', 'class="ac b"')}${text(68, 96, 15, 'git log --graph --oneline --decorate', 'class="s"')}</g>`;

  let y = 142;
  const nodes = [];
  config.about.forEach((entry, i) => {
    const hash = shortHash(entry.message);
    const head = i === 0 ? '(HEAD -> main) ' : '';
    const date = entry.date || '';
    const dateW = textWidth(date, 14);
    const firstOffset = (hash.length + 1 + head.length) * cw;
    const maxChars = Math.floor((W - 48 - dateW - 28 - msgX) / cw);
    const lines = wrap(entry.message, maxChars - Math.ceil(firstOffset / cw));
    const delay = 0.35 + i * 0.32;
    let row = `<g class="a fade ${D.cls(delay + 0.08)}">`;
    row += text(msgX, y, fs, hash, 'class="ac"');
    let x = msgX + (hash.length + 1) * cw;
    if (head) {
      row += `<text x="${r2(x)}" y="${y}" font-size="${fs}"><tspan class="s">(</tspan><tspan class="ac b">HEAD -&gt; </tspan><tspan class="b">main</tspan><tspan class="s">)</tspan></text>`;
      x += head.length * cw;
    }
    lines.forEach((line, k) => (row += text(k === 0 ? x : msgX + (hash.length + 1) * cw, y + k * lineGap, fs, line)));
    row += text(W - 48, y, 14, date, 'class="s" text-anchor="end"');
    row += `</g>`;
    nodes.push({ y, delay });
    b += row;
    y += rowGap + (lines.length - 1) * lineGap;
  });

  const first = nodes[0].y - 6;
  const last = nodes[nodes.length - 1].y - 6;
  b += `<path d="M${gxX} ${first}V${last + 26}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round" pathLength="1" stroke-dasharray="1" class="a draw ${D.cls(0.2)}"/>`;
  nodes.forEach((n, i) => {
    b += sq(gxX - 8, n.y - 14, 16, i === 0 ? theme.accent : theme.squares[i === 1 ? 3 : 2], `a pop ${D.cls(n.delay)}`, 3.5);
  });

  const H = y - rowGap + 52;
  const desc = config.about.map((e) => `${shortHash(e.message)} ${e.message} (${e.date})`).join('; ');
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: 'About — git log', desc, body: b, delays: D }),
    alt: `About ${config.name}, as a git log, newest first: ${config.about.map((e) => e.message).join('; ')}`,
  };
}

// 3. Stack ------------------------------------------------------------------------------------------------
export async function stack(theme, { config }) {
  const W = 1280;
  const D = new Delays();
  const perRow = 8;
  const gap = 16;
  const tile = (W - 96 - gap * (perRow - 1)) / perRow;
  const top = 88;
  let b = cardTitle(theme, 48, 56, 'stack', `${config.stack.length} tools I build with`, W);
  config.stack.forEach((item, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = 48 + col * (tile + gap);
    const y = top + row * (tile + gap);
    const iconSize = 44;
    b += `<g class="a flip ${D.cls(0.15 + i * 0.09)}">`;
    b += sq(x, y, tile, theme.squares[0], '', 12);
    b += sq(x + 12, y + 12, 7, theme.accent, '', 1.5);
    b += icon(item.icon, item.fallback, x + (tile - iconSize) / 2, y + 30, iconSize, theme.text);
    b += text(x + tile / 2, y + tile - 20, 14, item.name, 'text-anchor="middle"');
    b += `</g>`;
  });
  const rows = Math.ceil(config.stack.length / perRow);
  const H = top + rows * tile + (rows - 1) * gap + 44;
  const names = config.stack.map((s) => s.name).join(', ');
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: 'Tech stack', desc: names, body: b, delays: D }),
    alt: `Tech stack: ${names}`,
  };
}

// 4. Stats --------------------------------------------------------------------------------------------------
export async function stats(theme, { data }) {
  const W = 630;
  const H = 380;
  const D = new Delays();
  const s = data.stats;
  const items = [
    ['commits', s.commits],
    ['PRs', s.pullRequests],
    ['issues', s.issues],
    ['stars', s.stars],
    ['repos', s.repositories],
    ['followers', s.followers],
  ];
  let b = cardTitle(theme, 32, 52, 'github stats');
  b += data.sample ? sampleBadge(theme, W - 32, 34) : text(W - 32, 52, 13, 'public · all time', 'class="s" text-anchor="end"');

  const maxBlocks = 8;
  const block = 14;
  const bp = 17;
  const base = 300;
  const slot = (W - 64) / items.length;
  const max = Math.max(10, ...items.map(([, v]) => v));
  items.forEach(([label, value], t) => {
    const blocks = value > 0 ? Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * maxBlocks)) : 0;
    const cx = 32 + slot * t + slot / 2;
    const x0 = cx - (3 * bp - (bp - block)) / 2;
    for (let r = 0; r < maxBlocks; r++)
      for (let c = 0; c < 3; c++) {
        const x = x0 + c * bp;
        const y = base - (r + 1) * bp;
        if (r < blocks) {
          const level = Math.min(4, 1 + Math.floor((r * 4) / maxBlocks));
          b += sq(x, y, block, theme.squares[level], `a drop ${D.cls(0.2 + t * 0.16 + r * 0.07 + c * 0.02)}`, 3);
        } else b += sq(x, y, block, theme.squares[0], '', 3);
      }
    const topY = base - maxBlocks * bp - 16;
    b += text(cx, topY, 20, formatNumber(value), `class="b a fade ${D.cls(0.5 + t * 0.16 + blocks * 0.07)}" text-anchor="middle"`);
    b += text(cx, base + 28, 13, label, 'class="s" text-anchor="middle"');
  });
  b += text(32, H - 22, 11, data.sample ? 'Sample values: real numbers appear after profile/fetch.mjs runs.' : 'Log scale. Public data from the GitHub API.', 'class="s"');

  const summary = items.map(([l, v]) => `${v} ${l}`).join(', ');
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: data.sample ? 'GitHub stats (sample data)' : 'GitHub stats', desc: summary, body: b, delays: D }),
    alt: data.sample ? `GitHub stats card showing sample data, not real numbers` : `GitHub stats: ${summary}`,
  };
}

// 5. Languages -------------------------------------------------------------------------------------------
export async function languages(theme, { data }) {
  const W = 630;
  const H = 380;
  const D = new Delays();
  const langs = languageSquares(data.languages);
  let b = cardTitle(theme, 32, 52, 'languages');
  b += data.sample ? sampleBadge(theme, W - 32, 34) : text(W - 32, 52, 13, 'by code size', 'class="s" text-anchor="end"');

  const pitch = 25.5;
  const size = 21;
  const gx = 40;
  const gy = 84;
  const fills = [];
  langs.forEach((l, i) => {
    for (let k = 0; k < l.squares; k++) fills.push(theme.langs[i % theme.langs.length]);
  });
  for (let i = 0; i < 100; i++) {
    const x = gx + (i % 10) * pitch;
    const y = gy + Math.floor(i / 10) * pitch;
    b += sq(x, y, size, theme.squares[0], '', 4);
    if (fills[i]) b += sq(x, y, size, fills[i], `a pop ${D.cls(0.2 + i * 0.018)}`, 4);
  }
  const lx = 330;
  if (!langs.length) b += text(lx, 110, 14, 'No public language data yet', 'class="s"');
  langs.forEach((l, i) => {
    const y = 104 + i * 38;
    b += `<g class="a fade ${D.cls(0.3 + i * 0.12)}">`;
    b += sq(lx, y - 13, 15, theme.langs[i % theme.langs.length], '', 3.5);
    b += text(lx + 26, y, 15, l.name);
    b += text(W - 40, y, 15, `${l.squares}%`, 'class="s" text-anchor="end"');
    b += `</g>`;
  });
  b += text(32, H - 22, 11, data.sample ? 'Sample values: real numbers appear after profile/fetch.mjs runs.' : 'One square = 1% of code in public repositories.', 'class="s"');

  const summary = langs.map((l) => `${l.name} ${l.squares}%`).join(', ');
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: data.sample ? 'Languages (sample data)' : 'Languages', desc: summary || 'No data', body: b, delays: D }),
    alt: data.sample ? 'Languages card showing sample data, not real numbers' : `Languages by code size: ${summary}`,
  };
}

// 6. Streak --------------------------------------------------------------------------------------------------
export async function streak(theme, { data }) {
  const W = 1280;
  const H = 290;
  const D = new Delays();
  const days = data.calendar.days;
  const levels = calendarLevels(days);
  const { longest, current } = streaks(days);
  const total = data.calendar.total;
  let b = cardTitle(theme, 48, 52, 'contributions');
  b += data.sample ? sampleBadge(theme, 916 - 24, 34) : text(916 - 24, 52, 13, 'last 12 months · public', 'class="s" text-anchor="end"');

  const pitch = 16;
  const size = 13;
  const gx = 48;
  const gy = 104;
  const dow0 = days.length ? new Date(days[0].date + 'T00:00:00Z').getUTCDay() : 0;
  let lastLabelCol = -10;
  const pos = days.map((d, i) => {
    const k = i + dow0;
    return { col: Math.floor(k / 7), row: k % 7 };
  });
  days.forEach((d, i) => {
    const { col, row } = pos[i];
    const x = gx + col * pitch;
    const y = gy + row * pitch;
    b += sq(x, y, size, theme.squares[levels[i]], `a pop ${D.cls(col * 0.026 + row * 0.018)}`, 2.6);
    if (d.date.endsWith('-01') || i === 0) {
      if (col - lastLabelCol >= 3 && !(i === 0 && Number(d.date.slice(8)) > 20)) {
        b += text(x, gy - 12, 12, new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), 'class="s"');
        lastLabelCol = col;
      }
    }
  });

  // Longest streak lights up one day at a time.
  if (longest.length > 0) {
    const step = Math.min(0.08, 2.6 / longest.length);
    for (let k = 0; k < longest.length; k++) {
      const { col, row } = pos[longest.startIndex + k];
      b += `<rect x="${r2(gx + col * pitch - 1.5)}" y="${r2(gy + row * pitch - 1.5)}" width="${size + 3}" height="${size + 3}" rx="3.4" fill="none" stroke="${theme.text}" stroke-width="1.6" class="a pop ${D.cls(1.8 + k * step)}"/>`;
    }
  }

  // Legend.
  const ly = gy + 7 * pitch + 26;
  const lastCol = pos.length ? pos[pos.length - 1].col : 52;
  const gEnd = gx + (lastCol + 1) * pitch - (pitch - size);
  let lx = gEnd - textWidth('more', 12);
  let legend = text(gEnd, ly + 10, 12, 'more', 'class="s" text-anchor="end"');
  lx -= 8 + 5 * 15;
  theme.squares.forEach((c, i) => (legend += sq(lx + i * 15, ly, 11, c, '', 2.4)));
  legend += text(lx - 8, ly + 10, 12, 'less', 'class="s" text-anchor="end"');
  legend += `<rect x="${gx - 1.5}" y="${ly - 1.5}" width="14" height="14" rx="3.4" fill="none" stroke="${theme.text}" stroke-width="1.6"/>`;
  legend += text(gx + 22, ly + 10, 12, 'longest streak', 'class="s"');
  b += `<g class="a fade ${D.cls(0.9)}">${legend}</g>`;

  // Side panel.
  b += `<path d="M916 36V${H - 36}" stroke="${theme.border}"/>`;
  const px = 948;
  const first = days[0]?.date;
  const lastDay = days[days.length - 1]?.date;
  const range = (a, z) => (a ? (a === z ? formatDate(a) : `${formatDate(a, a.slice(0, 4) !== z.slice(0, 4))} – ${formatDate(z)}`) : 'no active streak');
  const panel = [
    ['total contributions', formatNumber(total), range(first, lastDay)],
    ['current streak', `${current.length} ${current.length === 1 ? 'day' : 'days'}`, range(current.start, current.end)],
    ['longest streak', `${longest.length} ${longest.length === 1 ? 'day' : 'days'}`, range(longest.start, longest.end)],
  ];
  panel.forEach(([label, value, dates], i) => {
    const y = 60 + i * 74;
    b += `<g class="a fade ${D.cls(0.6 + i * 0.2)}">`;
    b += text(px, y, 13, label, 'class="s"');
    b += text(px, y + 30, 26, value, `class="b${i === 2 ? ' ac' : ''}"`);
    b += text(px, y + 50, 12, dates, 'class="s"');
    b += `</g>`;
  });

  const summary = `${total} contributions (${range(first, lastDay)}); current streak ${current.length} days; longest streak ${longest.length} days (${range(longest.start, longest.end)})`;
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: data.sample ? 'Contributions (sample data)' : 'Contributions and streaks', desc: summary, body: b, delays: D }),
    alt: data.sample ? 'Contribution graph and streaks card showing sample data, not real contributions' : `Contribution graph: ${summary}`,
  };
}

// 7. Projects ------------------------------------------------------------------------------------------------
export async function projectsHeading(theme, { config }) {
  const W = 1280;
  const H = 120;
  const D = new Delays();
  const rand = rng('projects' + theme.name);
  let b = cardTitle(theme, 48, 54, 'projects');
  b += text(48, 86, 14, 'Selected work from my roles. Details on my portfolio.', `class="s a fade ${D.cls(0.2)}"`);
  const cols = 22;
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < 4; y++) {
      const r = rand();
      const lv = r < 0.35 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.94 ? 3 : 4;
      b += sq(W - 48 - (cols - x) * 15 + 3, 32 + y * 15, 12, theme.squares[lv], lv ? `a pop ${D.cls(x * 0.04 + y * 0.03)}` : '', 2.6);
    }
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: 'Projects', desc: 'Selected work', body: b, delays: D }),
    alt: 'Projects',
  };
}

export async function project(theme, { config }, p, index) {
  const W = 630;
  const H = 240;
  const D = new Delays();
  const rand = rng(p.name + theme.name);
  let b = '';
  // 2x2 mark.
  [3, 4, 2, 3].forEach((lv, i) => (b += sq(32 + (i % 2) * 12, 31 + Math.floor(i / 2) * 12, 10, theme.squares[lv], `a pop ${D.cls(0.1 + i * 0.06)}`, 2)));
  const nameLines = wrap(p.name, Math.floor((W - 64 - 40 - 40) / (19 * 0.6)));
  nameLines.forEach((line, i) => (b += text(70, 50 + i * 26, 19, line, `class="b a fade ${D.cls(0.2)}"`)));
  b += `<g class="a fade ${D.cls(0.3)}">${upRightArrow(W - 46, 36, theme.secondary)}</g>`;
  let y = 50 + nameLines.length * 26 + 16;
  wrap(p.description, Math.floor((W - 64) / (15 * 0.6)))
    .slice(0, 4)
    .forEach((line, i) => {
      b += text(32, y, 15, line, `class="s a fade ${D.cls(0.35 + i * 0.08)}"`);
      y += 23;
    });

  // Language and tags.
  const by = H - 34;
  let x = 32;
  let row = `<g class="a fade ${D.cls(0.7)}">`;
  row += sq(x, by - 11, 12, theme.accent, '', 3);
  row += text(x + 20, by, 13, p.language);
  x += 20 + textWidth(p.language, 13) + 20;
  for (const tag of p.tags) {
    const w = textWidth(tag, 12) + 20;
    row += `<rect x="${r2(x)}" y="${by - 17}" width="${r2(w)}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}"/>`;
    row += text(x + 10, by, 12, tag, 'class="s"');
    x += w + 8;
  }
  row += `</g>`;
  b += row;
  // Mini contribution strip, bottom right.
  for (let k = 0; k < 6; k++) {
    const lv = 1 + Math.floor(rand() * 4);
    b += sq(W - 32 - (6 - k) * 15 + 3, by - 11, 12, theme.squares[lv], `a pop ${D.cls(0.8 + k * 0.07)}`, 2.6);
  }

  const desc = `${p.name}. ${p.description} Language: ${p.language}. Tags: ${p.tags.join(', ')}.`;
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: `Project ${index + 1}: ${p.name}`, desc, body: b, delays: D }),
    alt: `Project: ${p.name}. ${p.description}`,
  };
}

// 8. Links -------------------------------------------------------------------------------------------------------
export async function link(theme, l) {
  const W = 300;
  const H = 100;
  const D = new Delays();
  let b = '';
  b += `<g class="a pop ${D.cls(0.1)}">${sq(20, 22, 56, theme.squares[0], '', 12)}${icon(l.icon, l.fallback, 34, 36, 28, theme.text)}</g>`;
  b += text(94, 48, 20, l.label, `class="b a fade ${D.cls(0.25)}"`);
  b += text(94, 74, 15, l.handle, `class="s a fade ${D.cls(0.35)}"`);
  b += `<g class="a fade ${D.cls(0.4)}">${upRightArrow(W - 34, 22, theme.secondary)}</g>`;
  [1, 2, 3, 4].forEach((lv, i) => (b += sq(W - 22 - (4 - i) * 11, H - 22, 8, theme.squares[lv], `a pop ${D.cls(0.45 + i * 0.07)}`, 2)));
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: `${l.label}: ${l.handle}`, desc: `${l.label} link`, body: b, delays: D }),
    alt: `${l.label}: ${l.handle}`,
  };
}

// 9. Footer --------------------------------------------------------------------------------------------------------
export async function footer(theme, { config }) {
  const W = 1280;
  const H = 150;
  const D = new Delays();
  const fs = 17;
  const cw = fs * 0.6;
  let b = '';
  const cmd = 'git push origin main';
  b += text(48, 50, fs, '$', `class="ac b a fade ${D.cls(0.05)}"`);
  [...cmd].forEach((c, i) => {
    if (c !== ' ') b += text(48 + (2 + i) * cw, 50, fs, c, `class="a fade ${D.cls(0.2 + i * 0.045)}"`);
  });
  const label = 'Writing objects:';
  const t1 = 0.2 + cmd.length * 0.045 + 0.2;
  b += text(48, 86, fs, label, `class="s a fade ${D.cls(t1)}"`);
  const barX = 48 + (label.length + 1) * cw;
  const n = 36;
  for (let i = 0; i < n; i++) {
    b += sq(barX + i * 15, 74, 12, theme.squares[0], '', 2.6);
    b += sq(barX + i * 15, 74, 12, theme.squares[Math.min(4, 1 + Math.floor((i * 4) / n))], `a pop ${D.cls(t1 + 0.1 + i * 0.04)}`, 2.6);
  }
  const t2 = t1 + 0.1 + n * 0.04;
  b += text(barX + n * 15 + 10, 86, fs, '100%', `class="s a fade ${D.cls(t2)}"`);
  const done = 'Everything up-to-date';
  b += text(48, 122, fs, done, `class="ac b a fade ${D.cls(t2 + 0.25)}"`);
  b += `<rect x="${r2(48 + (done.length + 1) * cw)}" y="107" width="${r2(cw)}" height="19" fill="${theme.text}" class="a blink"/>`;
  b += text(W - 48, 122, 13, `${config.username}/${config.username}`, 'class="s" text-anchor="end"');
  const css = `.blink{animation-name:blink;animation-duration:1.1s;animation-timing-function:steps(1)}@keyframes blink{0%{opacity:1}50%{opacity:0}}`;
  return {
    svg: await svgDoc({ width: W, height: H, theme, title: 'git push', desc: `$ ${cmd} — ${done}`, body: b, delays: D, css }),
    alt: `$ ${cmd}: ${done}`,
  };
}
