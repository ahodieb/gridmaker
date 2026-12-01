// All units are millimetres. Geometry is renderer-agnostic: the same scene
// feeds the SVG preview and the PDF export, so what you see is what prints.

export const PAPERS = {
  A5: { w: 148, h: 210 },
  A4: { w: 210, h: 297 },
};

// Kokuyo sketchbook inner page (portrait).
export const NOTEBOOK = { w: 91, h: 160, name: 'Kokuyo sketchbook' };

export const DEFAULTS = {
  paper: 'A5',
  // Notebook page as cut: the Kokuyo sketchbook paper.
  // Kokuyo paper is 91 × 160; 89 × 159 is what fit after cutting test prints.
  nbWidth: 89,
  nbHeight: 159,
  orientation: 'portrait',
  gridSize: 3,
  lineWidth: 0.2,
  bgColor: '#f8f1df', // Cream
  gridColor: '#9fb3c8',
  majorEvery: 0,
  majorWidth: 0.4,
  margin: 5,
  gridArea: 'page', // 'page' (within margins) | 'notebook' (only the cut area)
  layout: 'auto', // 'auto' | 'single' | 'spread'
  showOverlay: true,
  cutStyle: 'dashed', // 'off' | 'ticks' | 'dashed' | 'dotted'
  cutWidth: 0.2,
  cutColor: '#666666',
  alignCut: true, // nudge the cut rect to fit the most whole cells
  roundCorners: true,
  cornerRadius: 5,
  cornerStyle: 'solid', // 'solid' | 'dashed' | 'dotted'
  cornerWidth: 0.2,
  cornerColor: '#666666',

  pageType: 'grid', // 'grid' | 'calendar'

  // Calendar
  calView: 'month', // 'month' | 'week' | 'month+weeks'
  calMonth: '', // 'YYYY-MM'; empty = current month
  weekStart: '1', // '1' Monday | '0' Sunday
  monthStyle: 'grid', // 'grid' | 'list'
  weekStyle: 'boxes', // 'boxes' | 'timeline'
  weekNotes: true,
  hourStart: 8,
  hourEnd: 22,
  monthTwoSided: false, // split the month over the front and back of the sheet
  monthSplitAt: 'week', // 'week' | 'half': where a split by weeks may cut
  monthRowFit: 'fill', // 'fill' | 'same': box height per side when weeks are split
  calTitleGap: 4, // mm from the table edge to the title baseline
  calTitlePos: 'bottom', // 'top' | 'bottom': where the month / week title goes
  calTurn: 'ccw', // 'none' | 'ccw': lay the calendar out sideways on the page
  calBgColor: 'none', // light tints printed badly in the first test print
  calPadding: 3,
  calLineColor: '#6b7b8c',
  calLineWidth: 0.15,
  calGuide: 'lines', // 'none' | 'lines' | 'grid': writing guide inside boxes
  calGuideSpacing: 2.4,
  calGuideWidth: 0.1,
  calGuideColor: '#bdbbc3',
  calTextColor: '#333333',
  calShadeWeekends: true,
  // Weekend presets are ~3× stronger than the first pale tints: the test
  // print showed yellow ink only shows from ~50%, so pale tints came out bluish.
  calWeekendFill: '#f3db5a',
};

export function paperSize(s) {
  const p = PAPERS[s.paper];
  return s.orientation === 'landscape' ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}

export function resolveLayout(s) {
  if (s.layout !== 'auto') return s.layout;
  return s.paper === 'A4' ? 'spread' : 'single';
}

// Notebook cut rectangle, centred on the paper.
export function notebookRect(s) {
  const paper = paperSize(s);
  const spread = resolveLayout(s) === 'spread';
  const pw = Number(s.nbWidth) || NOTEBOOK.w;
  const w = spread ? pw * 2 : pw;
  const h = Number(s.nbHeight) || NOTEBOOK.h;
  return {
    x: (paper.w - w) / 2,
    y: (paper.h - h) / 2,
    w,
    h,
    spread,
    fits: w <= paper.w && h <= paper.h,
  };
}

function intersect(a, b) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
}

// Grid line positions along one axis, anchored on `center` so the grid is
// symmetric around the notebook (and the spread fold lands on a line).
function positions(start, end, center, step) {
  const out = [];
  const kMin = Math.ceil((start - center) / step - 1e-9);
  const kMax = Math.floor((end - center) / step + 1e-9);
  for (let k = kMin; k <= kMax; k++) out.push({ v: center + k * step, k });
  return out;
}

function strokeStyle(style, width) {
  if (style === 'dashed') return { dash: [3, 2], cap: 'butt' };
  if (style === 'dotted') return { dash: [0, Math.max(1, width * 4)], cap: 'round' };
  return { cap: 'butt' };
}

// Quarter circle of radius r rounding the corner at (px, py). `a` and `b` are
// unit vectors pointing along the two edges away from the corner. A single
// cubic Bézier with k = 0.5523 matches a circle to within 0.03% of r.
const K = 0.5522847498;
function quarterArc(px, py, a, b, r) {
  return {
    p0: [px + a[0] * r, py + a[1] * r],
    c1: [px + a[0] * r * (1 - K), py + a[1] * r * (1 - K)],
    c2: [px + b[0] * r * (1 - K), py + b[1] * r * (1 - K)],
    p3: [px + b[0] * r, py + b[1] * r],
  };
}

// Whole grid cells between start and start + len for a grid anchored at `anchor`.
function fullCells(start, len, anchor, step) {
  return Math.max(0, positions(start, start + len, anchor, step).length - 1);
}

// Shift a cut edge so the span holds the most whole cells possible,
// floor(len / step), with the leftover split evenly between both edges. Picks
// the grid position nearest the original edge, so the cut moves by at most
// half a cell.
function alignAxis(start, len, anchor, step) {
  const n = Math.floor(len / step + 1e-9);
  const rem = len - n * step;
  const k = Math.round((start + rem / 2 - anchor) / step);
  return anchor + k * step - rem / 2;
}

function drawGrid(print, area, gx, gy, step, s, opts) {
  const color = opts.color || s.gridColor;
  const isMajor = (k) => s.majorEvery > 0 && k % s.majorEvery === 0;
  const minor = [];
  const major = [];
  for (const { v, k } of positions(area.x, area.x + area.w, gx, step)) {
    (isMajor(k) ? major : minor).push({ x1: v, y1: area.y, x2: v, y2: area.y + area.h });
  }
  for (const { v, k } of positions(area.y, area.y + area.h, gy, step)) {
    (isMajor(k) ? major : minor).push({ x1: area.x, y1: v, x2: area.x + area.w, y2: v });
  }
  for (const l of minor) print.push({ type: 'line', ...l, color, width: s.lineWidth });
  for (const l of major) print.push({ type: 'line', ...l, color, width: s.majorWidth });
}

// The plain grid page.
function gridContent(ctx) {
  ctx.drawGrid();
}

// Builds one printable page. `content(ctx)` draws the page body on top of the
// background and below the cut guides; without it this is the plain grid page.
// opts.back: the reverse side of a double-sided sheet; no cut guides, since
// you cut from the front.
export function buildScene(s, content, opts = {}) {
  const isGrid = !content;
  const paper = paperSize(s);
  const nb = notebookRect(s);
  const step = Math.max(0.5, Number(s.gridSize) || 5);

  // The grid is anchored on the centre of the paper-centred notebook rect.
  const gx = nb.x + nb.w / 2;
  const gy = nb.y + nb.h / 2;

  const before = { x: nb.x, y: nb.y };
  if (isGrid && s.alignCut) {
    // On a spread the fold already sits on a grid line, which gives each page
    // the most whole columns, so only the height is adjusted.
    if (!nb.spread) nb.x = alignAxis(nb.x, nb.w, gx, step);
    nb.y = alignAxis(nb.y, nb.h, gy, step);
  }
  const shift = { x: nb.x - before.x, y: nb.y - before.y };
  const cells = {
    cols: nb.spread
      ? fullCells(nb.x, nb.w / 2, gx, step) + fullCells(nb.x + nb.w / 2, nb.w / 2, gx, step)
      : fullCells(nb.x, nb.w, gx, step),
    rows: fullCells(nb.y, nb.h, gy, step),
  };

  const printable = {
    x: s.margin,
    y: s.margin,
    w: paper.w - 2 * s.margin,
    h: paper.h - 2 * s.margin,
  };
  // Grid pages fill the page or the cut area. Other pages fill only the cut
  // area plus a little bleed, so a slightly-off cut leaves no blank edge.
  const bleed = 2;
  const area = !isGrid
    ? intersect({ x: nb.x - bleed, y: nb.y - bleed, w: nb.w + 2 * bleed, h: nb.h + 2 * bleed }, printable)
    : s.gridArea === 'notebook' ? intersect(nb, printable) : printable;

  const print = []; // goes to PDF and preview
  const guide = []; // preview only

  const bg = isGrid ? s.bgColor : s.calBgColor;
  if (bg && bg !== 'none') print.push({ type: 'rect', ...area, fill: bg });

  const cx = nb.x + nb.w / 2; // fold position on a spread

  // Individual notebook pages inside the cut rect (two on a spread).
  const pages = nb.spread
    ? [
        { x: nb.x, y: nb.y, w: nb.w / 2, h: nb.h, side: 'left' },
        { x: cx, y: nb.y, w: nb.w / 2, h: nb.h, side: 'right' },
      ]
    : [{ x: nb.x, y: nb.y, w: nb.w, h: nb.h, side: 'single' }];

  const ctx = {
    s,
    print,
    area,
    nb,
    pages,
    step,
    drawGrid: (opts = {}) => drawGrid(print, opts.area || area, gx, gy, step, s, opts),
  };
  (content || gridContent)(ctx);

  const { x, y } = nb;
  const x2 = nb.x + nb.w;
  const y2 = nb.y + nb.h;
  const c = s.cutColor;
  const w = s.cutWidth;

  const cutGuides = !opts.back;
  if (cutGuides && (s.cutStyle === 'dashed' || s.cutStyle === 'dotted')) {
    // Full outline of the cut rectangle (plus the fold on a spread).
    const dash = strokeStyle(s.cutStyle, w);
    const edges = [
      [x, y, x2, y], [x2, y, x2, y2], [x2, y2, x, y2], [x, y2, x, y],
    ];
    if (nb.spread) edges.push([cx, y, cx, y2]);
    for (const [ax, ay, bx, by] of edges) {
      print.push({ type: 'line', x1: ax, y1: ay, x2: bx, y2: by, color: c, width: w, ...dash });
    }
  }

  if (cutGuides && s.cutStyle === 'ticks') {
    // Short ticks just outside each corner of the cut rectangle.
    const len = 5;
    const gap = 1;
    const ticks = [
      [x - gap - len, y, x - gap, y], [x, y - gap - len, x, y - gap],
      [x2 + gap, y, x2 + gap + len, y], [x2, y - gap - len, x2, y - gap],
      [x - gap - len, y2, x - gap, y2], [x, y2 + gap, x, y2 + gap + len],
      [x2 + gap, y2, x2 + gap + len, y2], [x2, y2 + gap, x2, y2 + gap + len],
    ];
    if (nb.spread) {
      ticks.push([cx, y - gap - len, cx, y - gap], [cx, y2 + gap, cx, y2 + gap + len]);
    }
    for (const [x1, y1, xx, yy] of ticks) {
      print.push({ type: 'line', x1, y1, x2: xx, y2: yy, color: c, width: w });
    }
  }

  if (cutGuides && s.roundCorners && s.cornerRadius > 0) {
    // Quarter-circle guides at the outer corners of the cut rectangle. On a
    // spread only the outer four, so the folded page gets rounded corners.
    const r = Math.min(s.cornerRadius, nb.h / 2, (nb.spread ? nb.w / 2 : nb.w) / 2);
    const style = strokeStyle(s.cornerStyle, s.cornerWidth);
    const corners = [
      // corner point, direction along the vertical edge, along the horizontal edge
      [x, y, [0, 1], [1, 0]],
      [x2, y, [0, 1], [-1, 0]],
      [x2, y2, [0, -1], [-1, 0]],
      [x, y2, [0, -1], [1, 0]],
    ];
    for (const [px, py, a, b] of corners) {
      print.push({
        type: 'curve',
        ...quarterArc(px, py, a, b, r),
        color: s.cornerColor,
        width: s.cornerWidth,
        ...style,
      });
    }
  }

  if (s.showOverlay) {
    guide.push({ type: 'margin', ...printable });
    guide.push({ type: 'waste', paper, nb });
    guide.push({ type: 'notebook', ...nb });
    if (nb.spread) guide.push({ type: 'fold', x: cx, y1: nb.y, y2: nb.y + nb.h });
  }

  return { paper, nb, area, print, guide, shift, cells };
}
