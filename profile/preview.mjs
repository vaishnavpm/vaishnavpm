// Local preview: the README in light and dark, side by side, at GitHub's README width.
// Usage: node profile/preview.mjs [port]   then open http://localhost:4173/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const port = Number(process.argv[2] || process.env.PORT || 4173);
const README_WIDTH = 830; // content width of a profile README on github.com

// Pin each <picture> to one theme, so both can be shown at once.
function forTheme(readme, theme) {
  return readme
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<picture>[\s\S]*?(<img\b[^>]*>)<\/picture>/g, (_, img) => img.replace(/-light\.svg"/, `-${theme}.svg"`));
}

async function page() {
  const readme = await readFile(join(root, 'README.md'), 'utf8');
  const panel = (theme, bg, fg) => `
  <section style="background:${bg};color:${fg}">
    <h2>${theme}</h2>
    <div class="readme">${forTheme(readme, theme)}</div>
  </section>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Profile preview</title>
<style>
body{margin:0;font-family:-apple-system,Segoe UI,sans-serif;display:flex;flex-wrap:wrap;gap:0}
section{flex:1 0 ${README_WIDTH + 64}px;padding:24px 32px;box-sizing:border-box}
h2{font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;opacity:.6;margin:0 0 16px;width:${README_WIDTH}px;margin-inline:auto}
.readme{width:${README_WIDTH}px;margin:0 auto}
.readme p{margin:0 0 16px}
.readme img{max-width:100%;box-sizing:content-box;vertical-align:middle}
.readme a{text-decoration:none}
</style></head><body>
${panel('dark', '#0d1117', '#e6edf3')}
${panel('light', '#ffffff', '#1f2328')}
</body></html>`;
}

const TYPES = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg' };

createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/' || url === '/index.html') {
      res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
      return res.end(await page());
    }
    const file = normalize(join(root, url));
    if (!file.startsWith(join(root, 'profile', 'cards'))) throw new Error('not found');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, () => console.log(`preview: http://localhost:${port}/`));
