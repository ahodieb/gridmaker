// Calendar pages: monthly overview and weekly planners, laid out inside the
// notebook cut area (one page, or two on a spread). All units are mm.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const MON3 = MONTHS.map((m) => m.slice(0, 3));
const WD3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD2 = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const DAY = 86400000;
const utc = (y, m, d) => new Date(Date.UTC(y, m, d));
const addDays = (date, n) => new Date(+date + n * DAY);
const daysIn = (y, m) => utc(y, m + 1, 0).getUTCDate();
const isWeekend = (wd) => wd === 0 || wd === 6;

export function currentMonth() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
}

function parseMonth(str) {
  const m = /^(\d{4})-(\d{2})$/.exec(str || '') || /^(\d{4})-(\d{2})$/.exec(currentMonth());
  return { year: +m[1], month: +m[2] - 1 };
}

function startOfWeek(date, ws) {
  return addDays(date, -((date.getUTCDay() - ws + 7) % 7));
}

// Weeks (by start date) that overlap the month.
function weeksOfMonth(year, month, ws) {
  const last = utc(year, month, daysIn(year, month));
  const out = [];
  for (let d = startOfWeek(utc(year, month, 1), ws); d <= last; d = addDays(d, 7)) out.push(d);
  return out;
}

function isoWeek(date) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of this week
  const jan4 = utc(d.getUTCFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / DAY - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
}

function weekLabel(start, ws) {
  const end = addDays(start, 6);
  const num = isoWeek(ws === 0 ? addDays(start, 1) : start);
  const a = `${MON3[start.getUTCMonth()]} ${start.getUTCDate()}`;
  const b = start.getUTCMonth() === end.getUTCMonth()
    ? `${end.getUTCDate()}`
    : `${MON3[end.getUTCMonth()]} ${end.getUTCDate()}`;
  return { num, range: `${a} – ${b}` };
}

// Pages to print for the current settings.
export function calendarPages(s) {
  const { year, month } = parseMonth(s.calMonth);
  const ws = Number(s.weekStart);
  const name = `${MONTHS[month]} ${year}`;
  const monthPages = s.monthTwoSided
    ? [
        { kind: 'month', year, month, part: 0, label: `${name} · front` },
        { kind: 'month', year, month, part: 1, back: true, label: `${name} · back` },
      ]
    : [{ kind: 'month', year, month, label: name }];
  const weekPages = weeksOfMonth(year, month, ws).map((start) => {
    const { num, range } = weekLabel(start, ws);
    return { kind: 'week', start, label: `Week ${num} · ${range}` };
  });
  if (s.calView === 'month') return monthPages;
  if (s.calView === 'week') return weekPages;
  return [...monthPages, ...weekPages];
}

// ---------------------------------------------------------------------------

const TITLE = 3.4; // font sizes (mm, em height)
const LABEL = 2.3;
const SMALL = 1.9;
const HEAD_H = 3.2; // weekday header row above the month boxes
const CAP = 0.72; // Helvetica capital height as a share of the font size

// Turned pages are drawn in a virtual space, each page frame at its own
// offset with width and height swapped, then rotated onto the real page.
const VSTRIDE = 1000;

export function calendarContent(page) {
  return (ctx) => {
    const { s, pages } = ctx;
    const fills = [];
    const guides = [];
    const lines = [];
    const texts = [];
    const lw = s.calLineWidth;
    const pen = {
      fill: (x, y, w, h) => fills.push({ type: 'rect', x, y, w, h, fill: s.calWeekendFill }),
      line: (x1, y1, x2, y2, extra = {}) =>
        lines.push({ type: 'line', x1, y1, x2, y2, color: s.calLineColor, width: lw, ...extra }),
      box(x, y, w, h, extra) {
        this.line(x, y, x + w, y, extra);
        this.line(x + w, y, x + w, y + h, extra);
        this.line(x + w, y + h, x, y + h, extra);
        this.line(x, y + h, x, y, extra);
      },
      // Writing guide inside a box: ruled lines or a grid, below a strip of
      // height `skip` kept clear for the box's label.
      guide(x, y, w, h, skip = 0) {
        const sp = Number(s.calGuideSpacing);
        if (s.calGuide === 'none' || !(sp > 0)) return;
        const g = { type: 'line', color: s.calGuideColor, width: s.calGuideWidth };
        const top = y + skip;
        for (let gy = top; gy < y + h - 0.3; gy += sp) {
          if (gy > y + 0.3) guides.push({ ...g, x1: x, y1: gy, x2: x + w, y2: gy });
        }
        if (s.calGuide === 'grid') {
          for (let gx = x + sp; gx < x + w - 0.3; gx += sp) guides.push({ ...g, x1: gx, y1: top, x2: gx, y2: y + h });
        }
      },
      text: (x, y, text, size, opts = {}) =>
        texts.push({
          type: 'text', x, y, text: String(text), size,
          color: s.calTextColor, align: opts.align || 'left', bold: !!opts.bold,
        }),
    };
    const shade = (wd) => s.calShadeWeekends && isWeekend(wd);
    const pad = Number(s.calPadding) || 0;
    const inner = pages.map((p) => ({ ...p, x: p.x + pad, y: p.y + pad, w: p.w - 2 * pad, h: p.h - 2 * pad }));
    const turn = s.calTurn === 'ccw' || s.calTurn === 'cw' ? s.calTurn : null;
    const turned = turn ? inner.map((r, i) => ({ ...r, x: i * VSTRIDE, y: 0, w: r.h, h: r.w })) : inner;
    // Each frame carries its body (top..bottom) and the title baseline, so
    // layouts don't care whether the title sits above or below.
    const atBottom = s.calTitlePos === 'bottom';
    // Title strip: at the bottom the baseline sits `gap` below the table; at
    // the top the capitals start at the inset edge and the table `gap` below.
    const TITLE_H = Math.max(TITLE * CAP, Number(s.calTitleGap) || 0);
    const frames = turned.map((f) => ({
      ...f,
      top: atBottom ? f.y : f.y + TITLE_H,
      bottom: atBottom ? f.y + f.h - TITLE_H : f.y + f.h,
      titleBase: atBottom ? f.y + f.h : f.y + TITLE * CAP,
    }));

    const draw = { month: { grid: monthGrid, list: monthList }, week: { boxes: weekBoxes, timeline: weekTimeline } };
    const style = page.kind === 'month' ? s.monthStyle : s.weekStyle;
    (draw[page.kind][style] || Object.values(draw[page.kind])[0])(page, frames, s, pen, shade);

    const out = [...fills, ...guides, ...lines, ...texts];
    ctx.print.push(...(turn ? out.map((p) => rotate(p, inner, turn)) : out));
  };
}

// Map a primitive from the virtual (turned) space onto the real page.
// 'ccw': the content's top faces the page's left edge (read with the page
// turned clockwise); 'cw': top faces the right edge.
function rotate(p, inner, turn) {
  const x0 = p.type === 'line' ? Math.min(p.x1, p.x2) : p.x;
  const i = Math.floor((x0 + VSTRIDE / 10) / VSTRIDE);
  const F = inner[i];
  const map = (x, y) => {
    const u = x - i * VSTRIDE;
    return turn === 'ccw' ? [F.x + y, F.y + F.h - u] : [F.x + F.w - y, F.y + u];
  };
  if (p.type === 'line') {
    const [x1, y1] = map(p.x1, p.y1);
    const [x2, y2] = map(p.x2, p.y2);
    return { ...p, x1, y1, x2, y2 };
  }
  if (p.type === 'rect') {
    const [ax, ay] = map(p.x, p.y);
    const [bx, by] = map(p.x + p.w, p.y + p.h);
    return { ...p, x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
  }
  const [x, y] = map(p.x, p.y);
  return { ...p, x, y, angle: turn === 'ccw' ? 90 : -90 }; // degrees, counter-clockwise
}

// Title row: main title on the first page, secondary text right-aligned on
// the last page (same page when single).
// "Dec 26"
const shortMonth = (year, month) => `${MON3[month]} ${String(year).slice(2)}`;

function title(pen, inner, main, secondary) {
  const first = inner[0];
  const last = inner[inner.length - 1];
  pen.text(first.x, first.titleBase, main, TITLE);
  if (secondary) pen.text(last.x + last.w, last.titleBase, secondary, LABEL, { align: 'right' });
}

// How far a w × h box is from square (1 = square).
const squareness = (w, h) => Math.max(w / h, h / w);

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// --- Month: 7-column box grid ------------------------------------------------
// The month is cut into `slots` pieces: one per notebook page, times two when
// printed front and back. Each slot gets a group of weekday columns and a
// group of week rows. Of the possible cuts (by weekday, by week, or both),
// the one whose boxes come out closest to square wins; ties go to cutting by
// weekday.
function monthGrid({ year, month, part }, inner, s, pen, shade) {
  const ws = Number(s.weekStart);
  const n = daysIn(year, month);
  const offset = (utc(year, month, 1).getUTCDay() - ws + 7) % 7;
  const allRows = Math.ceil((offset + n) / 7);
  const order = [...Array(7)].map((_, i) => ({ wd: (ws + i) % 7, idx: i }));
  const colGroups = {
    1: [order], // whole week, no notes column
    2: [order.slice(0, 4), [...order.slice(4), { notes: true }]],
    4: chunk([...order, { notes: true }], 2),
  };

  const sides = part == null ? 1 : 2;
  const slots = inner.length * sides;
  const cuts = { 1: [[1, 1]], 2: [[2, 1], [1, 2]], 4: [[4, 1], [2, 2], [1, 4]] }[slots];
  const r0 = inner[0];
  const bodyH = r0.bottom - r0.top - HEAD_H;
  const dayAt = (row, idx) => row * 7 + idx - offset + 1;
  const rowOf = (day) => Math.floor((day - 1 + offset) / 7);
  const groupsFor = (rg) => dayGroups(n, allRows, rg, rowOf, s.monthSplitAt);
  const score = ([cg, rg]) => squareness(r0.w / colGroups[cg][0].length, bodyH / groupsFor(rg).rows);
  const [cg, rg] = cuts.reduce((best, c) => (score(c) < score(best) - 1e-9 ? c : best));
  const { groups, rows: maxRows } = groupsFor(rg);
  // 'same': every side gets the row height of the side with the most weeks,
  // so boxes match front and back. 'fill': each side stretches its own weeks
  // to fill the page, so boxes can differ between sides.
  const rowsFor = (g) => (s.monthRowFit === 'same' ? maxRows : rowOf(g.d1) - rowOf(g.d0) + 1);

  const slotOf = (p) => (part ?? 0) * inner.length + p;
  const groupOf = (p) => groups[Math.floor(slotOf(p) / cg)];

  title(pen, inner, shortMonth(year, month));

  inner.forEach((r, p) => {
    const slot = slotOf(p);
    const cols = colGroups[cg][slot % cg];
    const g = groupOf(p);
    const firstRow = rowOf(g.d0);
    const rows = rowsFor(g);
    const headTop = r.top;
    const top = headTop + HEAD_H;
    const rowH = (r.bottom - top) / rows;
    const colW = r.w / cols.length;

    cols.forEach((c, ci) => {
      const x = r.x + ci * colW;
      pen.text(x + colW / 2, headTop + LABEL * CAP + 0.3, c.notes ? 'Notes' : WD3[c.wd], LABEL, { align: 'center', bold: true });
      for (let k = 0; k < rows; k++) {
        const y = top + k * rowH;
        if (c.notes) {
          pen.guide(x, y, colW, rowH);
          continue;
        }
        const day = dayAt(firstRow + k, c.idx);
        if (day < g.d0 || day > g.d1) continue;
        pen.guide(x, y, colW, rowH, LABEL + 1.5);
        if (shade(c.wd)) pen.fill(x, y, colW, rowH);
        pen.text(x + 1, y + LABEL + 0.6, day, LABEL);
      }
    });
    for (let k = 0; k <= rows; k++) pen.line(r.x, top + k * rowH, r.x + r.w, top + k * rowH);
    for (let ci = 0; ci <= cols.length; ci++) pen.line(r.x + ci * colW, top, r.x + ci * colW, r.bottom);
  });
}

// Split days 1..n into `rg` consecutive groups for the week-row cuts.
//   'week': cut only between weeks, choosing the week boundaries whose day
//           counts come closest to an even share.
//   'half': cut at even day counts, even mid-week (that week then shows on
//           both sides, each with its own days).
// `rows` is the most week rows any group spans, so every side uses the same
// row height.
function dayGroups(n, allRows, rg, rowOf, mode) {
  const groups = [];
  if (rg === 1) {
    groups.push({ d0: 1, d1: n });
  } else if (mode === 'half') {
    const size = Math.ceil(n / rg);
    for (let g = 0; g < rg; g++) groups.push({ d0: g * size + 1, d1: Math.min(n, (g + 1) * size) });
  } else {
    // Last day of each week row, then pick the row ends nearest each target.
    const rowEnd = [...Array(allRows)].map((_, k) => Math.min(n, Math.max(...[...Array(n)].map((_, i) => i + 1).filter((d) => rowOf(d) === k))));
    let start = 1;
    let row = 0;
    for (let g = 1; g < rg; g++) {
      const target = (g * n) / rg;
      let best = row;
      // Leave at least one row for each remaining group.
      for (let k = row; k <= allRows - 1 - (rg - g); k++) {
        if (Math.abs(rowEnd[k] - target) < Math.abs(rowEnd[best] - target)) best = k;
      }
      groups.push({ d0: start, d1: rowEnd[best] });
      start = rowEnd[best] + 1;
      row = best + 1;
    }
    groups.push({ d0: start, d1: n });
  }
  const rows = Math.max(...groups.map((g) => rowOf(g.d1) - rowOf(g.d0) + 1));
  return { groups, rows };
}

// --- Month: one line per day ---------------------------------------------------
// Days run in order through columns: one column per page (two when the page
// is wider than tall), across the pages of a spread, then onto the back.
function monthList({ year, month, part }, inner, s, pen, shade) {
  const ws = Number(s.weekStart);
  const n = daysIn(year, month);
  const all = [...Array(n)].map((_, i) => ({ day: i + 1, wd: utc(year, month, i + 1).getUTCDay() }));
  const sides = part == null ? 1 : 2;
  const perPage = inner[0].w > inner[0].h * 1.2 ? 2 : 1;
  const perCol = Math.ceil(n / (inner.length * sides * perPage));
  const colAt = (p, c) => ((part ?? 0) * inner.length + p) * perPage + c;
  const daysIn_ = (vc) => all.slice(vc * perCol, (vc + 1) * perCol);
  const gutter = 8;
  const colGap = 4;

  title(pen, inner, shortMonth(year, month));

  inner.forEach((r, p) => {
    const top = r.top;
    const rowH = (r.bottom - top) / perCol;
    const colW = (r.w - colGap * (perPage - 1)) / perPage;
    for (let c = 0; c < perPage; c++) {
      const days = daysIn_(colAt(p, c));
      if (!days.length) continue;
      const x = r.x + c * (colW + colGap);
      pen.line(x, top, x + colW, top);
      days.forEach(({ day, wd }, i) => {
        const y = top + i * rowH;
        const mid = y + rowH / 2 + LABEL * 0.35;
        if (shade(wd)) pen.fill(x, y, colW, rowH);
        pen.text(x + 0.6, mid, WD2[wd], SMALL);
        pen.text(x + gutter - 1, mid, day, LABEL, { align: 'right', bold: true });
        const weekEnds = (wd + 1) % 7 === ws;
        pen.line(x, y + rowH, x + colW, y + rowH, weekEnds ? { width: s.calLineWidth * 2.5 } : {});
      });
      pen.line(x + gutter, top, x + gutter, top + days.length * rowH);
    }
  });
}

function dayLabel(date, i) {
  const d = date.getUTCDate();
  const withMonth = i === 0 || d === 1;
  return `${WD3[date.getUTCDay()]} ${d}${withMonth ? ` ${MON3[date.getUTCMonth()]}` : ''}`;
}

// --- Week: day boxes -------------------------------------------------------------
// Days (and notes) are shared out over the pages, then laid out on each page
// in whatever grid makes the boxes closest to square. Tall grids read down
// the columns, wide grids read across the rows.
function weekBoxes({ start }, inner, s, pen, shade) {
  const ws = Number(s.weekStart);
  const { num, range } = weekLabel(start, ws);
  const slots = [...Array(7)].map((_, i) => ({ date: addDays(start, i), i }));
  if (s.weekNotes) slots.push({ notes: true });
  const sets = chunk(slots, Math.ceil(slots.length / inner.length));
  const gap = 1.5;

  const r0 = inner[0];
  const count = sets[0].length;
  const bodyH = r0.bottom - r0.top;
  const fit = (c) => {
    const rows = Math.ceil(count / c);
    const bw = (r0.w - gap * (c - 1)) / c;
    const bh = (bodyH - gap * (rows - 1)) / rows;
    return { c, rows, bw, bh, score: squareness(bw, bh) };
  };
  const layout = [...Array(count)].map((_, i) => fit(i + 1)).reduce((a, b) => (b.score < a.score - 1e-9 ? b : a));
  const byColumn = layout.rows >= layout.c;

  title(pen, inner, `Week ${num}`, range);

  inner.forEach((r, p) => {
    const top = r.top;
    (sets[p] || []).forEach((slot, j) => {
      const col = byColumn ? Math.floor(j / layout.rows) : j % layout.c;
      const row = byColumn ? j % layout.rows : Math.floor(j / layout.c);
      const x = r.x + col * (layout.bw + gap);
      const y = top + row * (layout.bh + gap);
      if (!slot.notes && shade(slot.date.getUTCDay())) pen.fill(x, y, layout.bw, layout.bh);
      pen.guide(x, y, layout.bw, layout.bh, LABEL + 2);
      pen.box(x, y, layout.bw, layout.bh);
      const label = slot.notes ? 'Notes' : dayLabel(slot.date, slot.i);
      pen.text(x + 1.2, y + LABEL + 1, label, LABEL, { bold: true });
    });
  });
}

// --- Week: hourly timeline ---------------------------------------------------------
function weekTimeline({ start }, inner, s, pen, shade) {
  const ws = Number(s.weekStart);
  const { num, range } = weekLabel(start, ws);
  const h0 = Math.max(0, Math.min(23, Number(s.hourStart)));
  const h1 = Math.max(h0 + 1, Math.min(24, Number(s.hourEnd)));
  const cols = [...Array(7)].map((_, i) => ({ date: addDays(start, i), i }));
  if (s.weekNotes && inner.length > 1) cols.push({ notes: true });
  const sets = inner.length === 1 ? [cols] : [cols.slice(0, 4), cols.slice(4)];
  const gutter = 5;
  const headH = 6;

  title(pen, inner, `Week ${num}`, range);

  inner.forEach((r, p) => {
    const set = sets[p];
    const top = r.top;
    const gridTop = top + headH;
    const bottom = r.bottom;
    const left = r.x + gutter;
    const colW = (r.x + r.w - left) / set.length;
    const rowH = (bottom - gridTop) / (h1 - h0);
    const dayCols = set.filter((c) => !c.notes).length;
    const dayRight = left + dayCols * colW;

    set.forEach((c, ci) => {
      const x = left + ci * colW;
      if (c.notes) {
        pen.text(x + colW / 2, top + 4, 'Notes', LABEL, { align: 'center', bold: true });
        return;
      }
      const wd = c.date.getUTCDay();
      if (shade(wd)) pen.fill(x, top, colW, bottom - top);
      pen.text(x + colW / 2, top + 2.4, WD2[wd], SMALL, { align: 'center' });
      pen.text(x + colW / 2, top + 5, c.date.getUTCDate(), LABEL, { align: 'center', bold: true });
    });

    for (let h = h0; h <= h1; h++) {
      const y = gridTop + (h - h0) * rowH;
      pen.line(left, y, dayRight, y);
      if (h < h1) {
        pen.text(left - 0.8, y + SMALL + 0.3, h, SMALL, { align: 'right' });
        const half = y + rowH / 2;
        pen.line(left, half, dayRight, half, { width: lw(s) * 0.6, dash: [0.4, 0.8] });
      }
    }
    pen.line(left, top, r.x + r.w, top);
    for (let ci = 0; ci <= set.length; ci++) pen.line(left + ci * colW, top, left + ci * colW, bottom);
    pen.line(dayRight, bottom, r.x + r.w, bottom);
  });
}

const lw = (s) => s.calLineWidth;
