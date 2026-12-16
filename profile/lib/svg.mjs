// Shared SVG building blocks: escaping, text measuring, font subsetting, animation CSS.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const FONT_FILES = {
  400: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};
const fontCache = {};
async function fontBuffer(weight) {
  fontCache[weight] ??= await readFile(FONT_FILES[weight]);
  return fontCache[weight];
}

export const CYCLE = 12; // seconds per build -> hold -> clear loop
export const CHAR = 0.6; // JetBrains Mono advance width, in em

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const textWidth = (s, size) => s.length * size * CHAR;
export const round = (n) => Math.round(n * 100) / 100;

// Wrap text into lines of at most maxChars characters, breaking on spaces.
export function wrap(text, maxChars) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (!line) line = word;
    else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Seeded pseudo-random numbers so renders are stable between runs.
export function rng(seedText) {
  let h = 2166136261;
  for (const c of String(seedText)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Animation delays are shared through classes (d0, d1, ...) in steps of 20 ms, to keep files small.
export class Delays {
  constructor() {
    this.used = new Set();
  }
  cls(seconds) {
    const n = Math.max(0, Math.round(seconds * 50));
    this.used.add(n);
    return `d${n}`;
  }
  css() {
    return [...this.used]
      .sort((a, b) => a - b)
      .map((n) => `.d${n}{animation-delay:${round(n / 50)}s}`)
      .join('');
  }
}

// Keyframes shared by every card. The base (un-animated) state of every element is the finished card,
// so the resting state and prefers-reduced-motion both show the complete card.
const BASE_CSS = `
.a{animation-duration:${CYCLE}s;animation-iteration-count:infinite;animation-fill-mode:backwards;animation-timing-function:cubic-bezier(.2,.7,.3,1);transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}
.fade{animation-name:fade}
.flip{animation-name:flip}
.drop{animation-name:drop}
.draw{animation-name:draw}
@keyframes pop{0%{opacity:0;transform:scale(.2)}3.5%{opacity:1;transform:scale(1.18)}6%{opacity:1;transform:scale(1)}87%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.2)}}
@keyframes fade{0%{opacity:0;transform:translateY(6px)}5%{opacity:1;transform:translateY(0)}87%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}5%{opacity:1;transform:scaleX(1.06)}7%{transform:scaleX(1)}87%{opacity:1;transform:scaleX(1)}92%,100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-36px)}5%{opacity:1;transform:translateY(2px)}7%{transform:translateY(0)}87%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(0)}}
@keyframes draw{0%{stroke-dashoffset:1}12%{stroke-dashoffset:0}87%{stroke-dashoffset:0;opacity:1}92%,100%{stroke-dashoffset:0;opacity:0}}
@media (prefers-reduced-motion:reduce){.a{animation:none!important}}`;

async function fontFaceCss(chars, weights) {
  let css = '';
  for (const weight of weights) {
    const sub = await subsetFont(await fontBuffer(weight), chars, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JBM';font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`;
  }
  return css;
}

function decode(s) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// Wraps a card body in a complete, self-contained SVG document.
export async function svgDoc({ width, height, theme, title, desc, body, delays, css = '' }) {
  const texts = [...body.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => decode(m[1]));
  const chars = [...new Set(texts.join('') + ' ')].join('');
  const weights = [400];
  if (/class="[^"]*\bb\b/.test(body)) weights.push(700);
  const fonts = texts.length ? await fontFaceCss(chars, weights) : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>${fonts}
text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:${theme.text}}
.b{font-weight:700}.s{fill:${theme.secondary}}.ac{fill:${theme.accentText}}
${BASE_CSS}
${css}
${delays ? delays.css() : ''}</style>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="18" fill="${theme.card}" stroke="${theme.border}"/>
${body}
</svg>
`;
}

// Small "Sample data" pill for cards that are not showing fetched data.
export function sampleBadge(theme, xRight, y) {
  const label = 'Sample data';
  const w = textWidth(label, 12) + 20;
  const x = xRight - w;
  return `<g><rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="none" stroke="${theme.accent}" stroke-dasharray="3 3"/><text x="${x + w / 2}" y="${y + 16}" font-size="12" text-anchor="middle" class="ac">${label}</text></g>`;
}

// Card title row: a small accent square and a label, with optional secondary text on the right.
export function cardTitle(theme, x, y, label, right = '', width = 0) {
  let out = `<rect x="${x}" y="${y - 13}" width="14" height="14" rx="3" fill="${theme.accent}"/>`;
  out += `<text x="${x + 24}" y="${y}" font-size="18" class="b">${esc(label)}</text>`;
  if (right) out += `<text x="${width - x}" y="${y}" font-size="13" class="s" text-anchor="end">${esc(right)}</text>`;
  return out;
}
