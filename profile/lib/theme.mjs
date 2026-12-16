// Warm red palette from the article, for both themes.
// squares: contribution levels from empty (0) to full (4).

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}
// n evenly spaced colours along a multi-stop ramp.
export function ramp(stops, n) {
  const rgb = stops.map(hexToRgb);
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (rgb.length - 1);
    const k = Math.min(Math.floor(t), rgb.length - 2);
    const f = t - k;
    return rgbToHex(rgb[k].map((v, c) => v + (rgb[k + 1][c] - v) * f));
  });
}

export const THEMES = {
  light: {
    name: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    accent: '#E1141A',
    accentText: '#B30F14', // accent for small text: keeps 4.5:1+ contrast on the card colour
    // Photo shades, ordered light -> deep. Dark pixels use deep shades on a light card.
    photo: ramp(['#F7C6BF', '#F08A80', '#E1141A', '#9A0B10', '#5C0609'], 7),
    langs: ['#9A0B10', '#E1141A', '#F08A80', '#F7C6BF', '#7A5E5A', '#C9A9A3'],
    sweep: '#FFFFFF',
  },
  dark: {
    name: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    accent: '#FF5A5E',
    accentText: '#FF5A5E',
    // Photo shades, ordered dim -> bright. Bright pixels use bright shades on a dark card.
    photo: ramp(['#5A0D12', '#9A1218', '#E1141A', '#FF5A5E', '#FFB3B5'], 7),
    langs: ['#FF5A5E', '#E1141A', '#9A1218', '#5A0D12', '#A98F8B', '#6B5552'],
    sweep: '#FFE3E3',
  },
};
