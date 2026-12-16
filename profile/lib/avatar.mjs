// Turns profile/avatar.jpg into a 40x40 grid of levels: -1 = background (empty square), 0..6 = shade.
// Level 0 is the darkest part of the photo and 6 the brightest.
import { access } from 'node:fs/promises';
import sharp from 'sharp';
import { pixelText } from './pixelfont.mjs';

export const GRID = 40;

export async function avatarLevels(path, crop, { tolerance = 60, subject = null } = {}) {
  try {
    await access(path);
  } catch {
    return null;
  }
  const img = sharp(path).rotate();
  const meta = await img.metadata();
  const side = Math.min(meta.width, meta.height);
  const c = crop || { left: 0, top: 0, size: 1 };
  const size = Math.round(side * c.size);
  const left = Math.max(0, Math.min(meta.width - size, Math.round(meta.width * c.left)));
  const top = Math.max(0, Math.min(meta.height - size, Math.round(meta.height * c.top)));

  const { data } = await img
    .extract({ left, top, width: size, height: size })
    .resize(GRID, GRID, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = [];
  const alpha = [];
  for (let i = 0; i < GRID * GRID; i++) {
    px.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
    alpha.push(data[i * 4 + 3]);
  }
  // A cut-out photo (transparent background) needs no guessing: transparency is the background.
  const cutOut = alpha.some((a) => a < 128);
  const lum = px.map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b);

  // Otherwise, background = pixels close to the border's median colour, flood-filled from the edges.
  // Optional subject ellipses (fractions of the crop) help when hair is as dark as the background:
  // everything outside the non-"face" ellipses is background, and a "solid" ellipse never is.
  // A "face" ellipse only marks the area the shade levels are taken from.
  const border = [];
  for (let i = 0; i < GRID; i++) border.push(i, (GRID - 1) * GRID + i, i * GRID, i * GRID + GRID - 1);
  const ref = [0, 1, 2].map((ch) => median(border.map((i) => px[i][ch])));
  const colourDist = (i) => Math.hypot(px[i][0] - ref[0], px[i][1] - ref[1], px[i][2] - ref[2]);
  const inside = (i, e) => {
    const fx = ((i % GRID) + 0.5) / GRID;
    const fy = (Math.floor(i / GRID) + 0.5) / GRID;
    return ((fx - e.cx) / e.rx) ** 2 + ((fy - e.cy) / e.ry) ** 2 <= 1;
  };
  const shapes = subject || [];
  const solid = (i) => shapes.some((e) => e.solid && inside(i, e));
  const dist = (i) => (solid(i) ? Infinity : colourDist(i));
  const bg = new Uint8Array(GRID * GRID);
  const outline = shapes.filter((e) => !e.face);
  let queue = cutOut ? [] : border.filter((i) => dist(i) < tolerance);
  if (cutOut) alpha.forEach((a, i) => a < 128 && (bg[i] = 1));
  else if (outline.length) {
    for (let i = 0; i < GRID * GRID; i++) if (!outline.some((e) => inside(i, e))) queue.push(i);
  }
  queue = [...new Set(queue)];
  queue.forEach((i) => (bg[i] = 1));
  while (queue.length) {
    const i = queue.pop();
    const x = i % GRID;
    const y = Math.floor(i / GRID);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      const j = ny * GRID + nx;
      if (!bg[j] && dist(j) < tolerance) {
        bg[j] = 1;
        queue.push(j);
      }
    }
  }

  // Keep the main subject: drop small specks (stray lights, noise) not connected to the largest shape.
  const comp = new Int32Array(GRID * GRID).fill(-1);
  const sizes = [];
  for (let s = 0; s < GRID * GRID; s++) {
    if (bg[s] || comp[s] >= 0) continue;
    const id = sizes.length;
    let count = 0;
    const stack = [s];
    comp[s] = id;
    while (stack.length) {
      const i = stack.pop();
      count++;
      const x = i % GRID;
      const y = Math.floor(i / GRID);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
        const j = ny * GRID + nx;
        if (!bg[j] && comp[j] < 0) {
          comp[j] = id;
          stack.push(j);
        }
      }
    }
    sizes.push(count);
  }
  const biggest = Math.max(0, ...sizes);
  for (let i = 0; i < GRID * GRID; i++) if (!bg[i] && sizes[comp[i]] < biggest * 0.05) bg[i] = 1;

  // Equalise into 7 levels so the face keeps its contrast. With subject shapes marked "face",
  // the levels come from the face area only, so dark hair does not flatten the face.
  const faces = shapes.filter((e) => e.face);
  const sample = (i) => !bg[i] && (!faces.length || faces.some((e) => inside(i, e)));
  const fg = lum.filter((_, i) => sample(i)).sort((a, b) => a - b);
  const cut = [1, 2, 3, 4, 5, 6].map((k) => fg[Math.floor((fg.length * k) / 7)] ?? 255);
  return lum.map((l, i) => (bg[i] ? -1 : cut.filter((t) => l >= t).length));
}

// Fallback with no photo: initials drawn large on the 40x40 grid. Never a generated face.
export function initialsLevels(fullName) {
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  const { width, on } = pixelText(initials);
  const scale = 3;
  const ox = Math.floor((GRID - width * scale) / 2);
  const oy = Math.floor((GRID - 7 * scale) / 2);
  const levels = new Array(GRID * GRID).fill(-1);
  for (const key of on) {
    const [x, y] = key.split(',').map(Number);
    for (let dy = 0; dy < scale; dy++)
      for (let dx = 0; dx < scale; dx++) levels[(oy + y * scale + dy) * GRID + ox + x * scale + dx] = 5;
  }
  return levels;
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}
