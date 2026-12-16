// Validates the rendered cards and README: well-formed XML, GitHub-safe content, alt text, files present.
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const dir = join(here, 'cards');
const problems = [];
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();

for (const f of files) {
  const svg = await readFile(join(dir, f), 'utf8');
  const valid = XMLValidator.validate(svg);
  if (valid !== true) problems.push(`${f}: invalid XML — ${valid.err.msg} (line ${valid.err.line})`);
  if (/<script\b/i.test(svg)) problems.push(`${f}: contains <script>`);
  if (/\son[a-z]+\s*=/i.test(svg)) problems.push(`${f}: contains an event handler attribute`);
  if (/(href|src)\s*=\s*"(?!#|data:)/i.test(svg)) problems.push(`${f}: references an external file`);
  if (/url\((?!#|data:)/i.test(svg.replace(/url\(data:[^)]*\)/g, ''))) problems.push(`${f}: loads an external url()`);
  if (/:hover/.test(svg)) problems.push(`${f}: uses :hover`);
  if (!/<title id="t">[^<]+<\/title>/.test(svg)) problems.push(`${f}: missing <title>`);
  if (!/prefers-reduced-motion/.test(svg)) problems.push(`${f}: missing reduced-motion rule`);
  if (/<text/.test(svg) && !/@font-face/.test(svg)) problems.push(`${f}: text without an embedded font`);
  const kb = (await stat(join(dir, f))).size / 1024;
  if (kb > 1024) problems.push(`${f}: ${kb.toFixed(0)} KB is large for GitHub's image proxy`);
}

const readme = await readFile(join(root, 'README.md'), 'utf8');
const imgs = [...readme.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
for (const img of imgs) {
  const alt = /alt="([^"]*)"/.exec(img)?.[1];
  const src = /src="([^"]*)"/.exec(img)?.[1];
  if (!alt || alt.trim().length < 3) problems.push(`README: image ${src} has no alt text`);
}
for (const m of readme.matchAll(/(?:src|srcset)="([^"]+\.svg)"/g)) {
  if (!files.includes(m[1].split('/').pop())) problems.push(`README: ${m[1]} does not exist`);
}
if (/<script\b/i.test(readme)) problems.push('README: contains <script>');

if (problems.length) {
  console.error(`check: ${problems.length} problem(s)\n- ` + problems.join('\n- '));
  process.exit(1);
}
console.log(`check: ${files.length} SVG cards are valid, ${imgs.length} README images have alt text`);
