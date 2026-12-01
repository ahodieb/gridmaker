// Colour & scale test sheet. One print answers:
//   - Is the printer scaling the page? (rulers: measure them)
//   - Is the yellow ink weak? (CMYK rows: ink sent straight to the printer)
//   - Is the RGB -> ink conversion losing yellow? (RGB rows vs CMYK rows)
//   - Which background / weekend tints print true, and how strong they need
//     to be? (each preset at increasing depth)
import { paperSize, notebookRect } from './geometry.js';

// The original pale tints, shown at increasing strength. The weekend
// presets in index.html were picked from the ×3 column of this sheet.
const BACKGROUNDS = [
  ['White', '#ffffff'], ['Ivory', '#fdfbf4'], ['Cream', '#f8f1df'], ['Sepia', '#f1e4c8'],
  ['Kraft', '#e6d3b3'], ['Pale grey', '#f2f2f0'], ['Mint', '#eef5ec'], ['Pale blue', '#ebf2f8'], ['Blush', '#faeef0'],
];
const WEEKENDS = [
  ['Sand', '#efe4c9'], ['Kraft', '#e6d3b3'], ['Peach', '#fbe7d6'], ['Butter', '#fbf3c8'], ['Sage', '#e5f0e1'],
  ['Sky', '#e3ecf5'], ['Lavender', '#ebe6f3'], ['Rose', '#f6e3e3'], ['Grey', '#e8e8e6'],
];
const INK_STEPS = [0.05, 0.1, 0.25, 0.5, 1];
const DEPTHS = [1, 1.5, 2, 3, 4];

const hexToRgb = (h) => h.match(/\w\w/g).map((x) => parseInt(x, 16) / 255);
const rgbToHex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
// Push a tint further from white by `k`: k = 2 is twice as much colour.
const deepen = (hex, k) => rgbToHex(hexToRgb(hex).map((v) => 1 - k * (1 - v)));
// Screen approximation of a CMYK patch, for the preview only.
const cmykToHex = ([c, m, y, k]) => rgbToHex([(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)]);

export function buildColorTest(s) {
  const paper = paperSize(s);
  const print = [];
  const ox = (paper.w - 148) / 2; // laid out for A5 width, centred on bigger paper
  const text = (x, y, t, size, opts = {}) =>
    print.push({ type: 'text', x: x + ox, y, text: t, size, color: opts.color || '#333333', align: opts.align || 'left', bold: !!opts.bold });
  const line = (x1, y1, x2, y2, width = 0.15) =>
    print.push({ type: 'line', x1: x1 + ox, y1, x2: x2 + ox, y2, color: '#000000', width });
  const patch = (x, y, w, h, fill, cmyk) => {
    print.push({ type: 'rect', x: x + ox, y, w, h, fill, ...(cmyk ? { cmyk } : {}) });
    // thin outline so even near-white patches show their edges
    line(x, y, x + w, y, 0.08); line(x + w, y, x + w, y + h, 0.08);
    line(x + w, y + h, x, y + h, 0.08); line(x, y + h, x, y, 0.08);
  };

  text(22, 13, 'Colour & scale test', 3.4, { bold: true });
  text(22, 17, 'Print at Actual size / 100%. Measure the rulers; compare the patches.', 1.9, { color: '#666666' });

  // Rulers: 100 mm across, 150 mm down, 1 mm ticks.
  const rx = 24, ry = 23;
  line(rx, ry, rx + 100, ry, 0.2);
  for (let i = 0; i <= 100; i++) {
    const len = i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1.2;
    line(rx + i, ry, rx + i, ry + len);
    if (i % 10 === 0) text(rx + i, ry + 5.2, String(i), 1.7, { align: 'center' });
  }
  text(rx + 102, ry + 2, '100 mm', 1.9, { bold: true });
  const vx = 12, vy = 32;
  line(vx, vy, vx, vy + 150, 0.2);
  for (let i = 0; i <= 150; i++) {
    const len = i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1.2;
    line(vx, vy + i, vx + len, vy + i);
    if (i % 10 === 0) text(vx + 3.6, vy + i + 0.6, String(i), 1.6);
  }
  text(vx - 1, vy + 154, '150 mm', 1.9, { bold: true });

  // Patch table
  const labelX = 22, x0 = 46, pw = 17, gap = 1.2, ph = 4.6, rowGap = 0.9;
  let y = 34;
  const section = (title, cols) => {
    y += 2.4;
    text(labelX, y, title, 2.1, { bold: true });
    cols.forEach((c, i) => text(x0 + i * (pw + gap) + pw / 2, y, c, 1.7, { align: 'center', color: '#666666' }));
    y += 1.2;
  };
  const row = (label, cells) => {
    text(labelX, y + ph * 0.7, label, 1.9);
    cells.forEach(({ fill, cmyk, note }, i) => {
      const x = x0 + i * (pw + gap);
      patch(x, y, pw, ph, fill, cmyk);
      const [r, g, b] = hexToRgb(fill);
      const dark = 0.299 * r + 0.587 * g + 0.114 * b < 0.55;
      text(x + 0.8, y + ph - 0.9, note, 1.4, { color: dark ? '#ffffff' : '#555555' });
    });
    y += ph + rowGap;
  };

  const pct = (v) => `${Math.round(v * 100)}%`;
  section('Ink, sent as CMYK', INK_STEPS.map(pct));
  [['Cyan', 0], ['Magenta', 1], ['Yellow', 2], ['Black', 3]].forEach(([name, ch]) =>
    row(name, INK_STEPS.map((v) => {
      const cmyk = [0, 0, 0, 0];
      cmyk[ch] = v;
      return { fill: cmykToHex(cmyk), cmyk, note: '' };
    })));

  section('Same, sent as RGB', INK_STEPS.map(pct));
  row('Yellow', INK_STEPS.map((v) => ({ fill: rgbToHex([1, 1, 1 - v]), note: '' })));
  row('Cyan', INK_STEPS.map((v) => ({ fill: rgbToHex([1 - v, 1, 1]), note: '' })));

  const depthCols = DEPTHS.map((k) => (k === 1 ? 'preset' : `×${k}`));
  section('Backgrounds', depthCols);
  for (const [name, hex] of BACKGROUNDS) row(name, DEPTHS.map((k) => { const f = deepen(hex, k); return { fill: f, note: f.slice(1) }; }));
  section('Weekend shades', depthCols);
  for (const [name, hex] of WEEKENDS) row(name, DEPTHS.map((k) => { const f = deepen(hex, k); return { fill: f, note: f.slice(1) }; }));

  return {
    paper,
    nb: notebookRect(s),
    area: { x: 0, y: 0, w: paper.w, h: paper.h },
    print,
    guide: [],
    shift: { x: 0, y: 0 },
    cells: { cols: 0, rows: 0 },
  };
}
