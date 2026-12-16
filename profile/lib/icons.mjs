// Logos from simple-icons, with simple line icons where simple-icons has no mark.
import * as simpleIcons from 'simple-icons';

const bySlug = new Map(
  Object.values(simpleIcons)
    .filter((i) => i && i.slug)
    .map((i) => [i.slug, i])
);

// Line icons drawn on a 24x24 grid, stroked.
const LINE = {
  pipeline:
    '<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 6h9M6.3 8.2l4.4 7.6M17.7 8.2l-4.4 7.6"/>',
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.2v.1M12 17v-6.5M12 13.5c0-3 5-3.6 5 0V17"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  box: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10 10v10"/>',
};

// Returns SVG markup for an icon of the given size at (x, y), in one colour.
export function icon(slug, fallback, x, y, size, color) {
  const s = round(size / 24);
  const si = slug ? bySlug.get(slug) : null;
  if (si) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="${si.path}" fill="${color}"/></g>`;
  }
  const line = LINE[fallback] || LINE.box;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${line}</g>`;
}

export function hasSimpleIcon(slug) {
  return Boolean(slug && bySlug.has(slug));
}

function round(n) {
  return Math.round(n * 1000) / 1000;
}
