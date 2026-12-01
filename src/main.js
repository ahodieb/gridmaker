import { DEFAULTS, resolveLayout } from './geometry.js';
import { pageList, buildPage } from './scenes.js';
import { currentMonth } from './calendar.js';
import { renderSvg } from './render-svg.js';
import { exportPdf } from './render-pdf.js';
import { toHash, fromHash } from './url-state.js';
import { PRESETS } from './presets.js';

const STORAGE_KEY = 'gridmaker.settings.v1';

const fresh = () => ({ ...DEFAULTS, calMonth: currentMonth() });

function fixUp(s) {
  if (s.calTurn === 'cw') s.calTurn = 'ccw'; // the two turned directions were merged into one
  return s.calMonth ? s : { ...s, calMonth: currentMonth() };
}

// Settings come from the URL when it has them (a bookmark or shared link),
// otherwise from the last session in this browser.
function load() {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {}
  const url = fromHash(location.hash);
  return {
    settings: fixUp({ ...fresh(), ...stored, ...(url?.settings || {}) }),
    pageIndex: url?.pageIndex || 0,
  };
}

let { settings, pageIndex } = load();
let lastHash = '';

// Keep the URL in step with the state, with browser history as undo:
//   'push'     always a new history entry (Reset)
//   'coalesce' a new entry, unless the previous change was under a second
//              ago, in which case it's folded in. Typing a number or dragging
//              a colour picker becomes one undo step, not dozens.
//   'replace'  update the current entry (paging, loading a link)
const COALESCE_MS = 1000;
let lastEdit = 0;
function writeUrl(mode = 'replace') {
  const hash = toHash(settings, pageIndex);
  lastHash = hash;
  if (hash === location.hash) return;
  const now = Date.now();
  const push = mode === 'push' || (mode === 'coalesce' && now - lastEdit > COALESCE_MS);
  if (mode !== 'replace') lastEdit = now;
  if (push) history.pushState(null, '', hash);
  else history.replaceState(null, '', hash);
}

// Back / forward, or a different link pasted into this tab: load that state.
function onUrlChange() {
  if (location.hash === lastHash) return;
  ({ settings, pageIndex } = load());
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  lastEdit = 0; // the next edit after an undo starts a fresh entry
  update();
}
window.addEventListener('popstate', onUrlChange);
window.addEventListener('hashchange', onUrlChange);
const svg = document.getElementById('preview');
const sheet = document.querySelector('.sheet');
const wrap = document.querySelector('.sheet-wrap');
const stage = document.querySelector('.stage');
const info = document.getElementById('info');

function set(key, value) {
  settings = { ...settings, [key]: value };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  update('coalesce');
}

// Bind inputs
for (const input of document.querySelectorAll('input[data-key]')) {
  const key = input.dataset.key;
  input.addEventListener('input', () => {
    if (input.type === 'checkbox') set(key, input.checked);
    else if (input.type === 'number') {
      const n = parseFloat(input.value);
      if (!Number.isNaN(n)) set(key, n);
    } else set(key, input.value);
  });
}
for (const seg of document.querySelectorAll('.seg[data-key]')) {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) set(seg.dataset.key, b.value);
  });
}
for (const p of document.querySelectorAll('[data-preset]')) {
  p.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) set(p.dataset.preset, parseFloat(b.value));
  });
}

for (const sw of document.querySelectorAll('[data-swatch]')) {
  for (const b of sw.querySelectorAll('button')) b.style.background = b.value;
  sw.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) set(sw.dataset.swatch, b.value);
  });
}

function fileName(pages) {
  const sz = `${settings.paper}`;
  if (settings.pageType === 'colortest') return `colour-test-${sz}`;
  if (settings.pageType !== 'calendar') return `grid-${sz}-${settings.gridSize}mm`;
  const one = pages.length === 1 ? `-${pages[0].label}` : '';
  return `calendar-${settings.calMonth}-${settings.calView}${one}-${sz}`.replace(/[^\w.-]+/g, '_');
}

document.getElementById('export').addEventListener('click', () => {
  const pages = pageList(settings);
  exportPdf(pages.map((p) => buildPage(settings, p)), settings, fileName(pages));
});
document.getElementById('export-one').addEventListener('click', () => {
  const page = pageList(settings)[pageIndex];
  exportPdf([buildPage(settings, page)], settings, fileName([page]));
});
document.getElementById('prev').addEventListener('click', () => { pageIndex--; update(); });
document.getElementById('next').addEventListener('click', () => { pageIndex++; update(); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input')) return;
  if (e.key === 'ArrowLeft') { pageIndex--; update(); }
  if (e.key === 'ArrowRight') { pageIndex++; update(); }
});
document.getElementById('copy-link').addEventListener('click', async (e) => {
  writeUrl();
  await navigator.clipboard.writeText(location.href);
  const b = e.currentTarget;
  b.textContent = 'Link copied';
  setTimeout(() => (b.textContent = 'Copy link'), 1500);
});
// Presets: apply on top of the current settings (keeps the chosen month),
// as their own undo step.
const presetBox = document.getElementById('preset-buttons');
for (const preset of PRESETS) {
  const b = document.createElement('button');
  b.textContent = preset.label;
  b.title = preset.title;
  b.dataset.preset = preset.id;
  b.addEventListener('click', () => {
    settings = { ...settings, ...preset.settings };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    pageIndex = 0;
    update('push');
  });
  presetBox.append(b);
}

document.getElementById('reset').addEventListener('click', () => {
  settings = fresh();
  localStorage.removeItem(STORAGE_KEY);
  update('push');
});

// data-show="key=a|b;other!=c": visible when every condition holds.
function visible(expr) {
  return expr.split(';').every((cond) => {
    const [, key, op, vals] = /^(\w+)(!?=)(.*)$/.exec(cond.trim());
    const hit = vals.split('|').includes(String(settings[key]));
    return op === '=' ? hit : !hit;
  });
}

function syncControls() {
  // Highlight a preset while the current settings still match it exactly.
  for (const b of presetBox.querySelectorAll('button')) {
    const p = PRESETS.find((x) => x.id === b.dataset.preset);
    b.classList.toggle('active', Object.entries(p.settings).every(([k, v]) => settings[k] === v));
  }
  for (const el of document.querySelectorAll('[data-show]')) el.hidden = !visible(el.dataset.show);
  for (const input of document.querySelectorAll('input[data-key]')) {
    const v = settings[input.dataset.key];
    if (input.type === 'checkbox') input.checked = !!v;
    else if (input.type === 'color') input.value = /^#[0-9a-f]{6}$/i.test(v) ? v : '#ffffff'; // 'none' = no colour
    else if (document.activeElement !== input) input.value = v;
  }
  for (const seg of document.querySelectorAll('.seg[data-key]')) {
    for (const b of seg.querySelectorAll('button')) {
      b.classList.toggle('active', b.value === settings[seg.dataset.key]);
    }
  }
  for (const p of document.querySelectorAll('[data-preset]')) {
    for (const b of p.querySelectorAll('button')) {
      b.classList.toggle('active', parseFloat(b.value) === settings[p.dataset.preset]);
    }
  }
  for (const sw of document.querySelectorAll('[data-swatch]')) {
    const cur = String(settings[sw.dataset.swatch]).toLowerCase();
    for (const b of sw.querySelectorAll('button')) b.classList.toggle('active', b.value === cur);
  }
}

function fit() {
  const w = +svg.dataset.w;
  const h = +svg.dataset.h;
  if (!w) return;
  const pad = 64;
  const availW = stage.clientWidth - pad;
  const availH = stage.clientHeight - pad - 90;
  // A turned calendar is previewed with the whole sheet rotated, so it reads
  // the way you'll hold the notebook: 'ccw' content is read by turning the
  // page clockwise, and vice versa.
  const turn = settings.pageType === 'calendar' ? settings.calTurn : 'none';
  const deg = { ccw: 90, cw: -90 }[turn] || 0;
  const [vw, vh] = deg ? [h, w] : [w, h]; // on-screen footprint
  const scale = Math.min(availW / vw, availH / vh);
  sheet.style.width = `${w * scale}px`;
  sheet.style.height = `${h * scale}px`;
  sheet.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
  wrap.style.width = `${vw * scale}px`;
  wrap.style.height = `${vh * scale}px`;
}

function update(historyMode = 'replace') {
  syncControls();
  const pages = pageList(settings);
  pageIndex = Math.max(0, Math.min(pages.length - 1, pageIndex));
  writeUrl(historyMode);
  const scene = buildPage(settings, pages[pageIndex]);
  renderSvg(svg, scene);
  fit();

  document.getElementById('pager').hidden = pages.length < 2;
  document.getElementById('export-one-row').hidden = pages.length < 2;
  document.getElementById('page-label').textContent = `${pages[pageIndex].label}  (${pageIndex + 1}/${pages.length})`;
  document.getElementById('prev').disabled = pageIndex === 0;
  document.getElementById('next').disabled = pageIndex === pages.length - 1;
  document.getElementById('export').textContent = pages.length > 1 ? `Export PDF (${pages.length} pages)` : 'Export PDF';

  const { paper, nb, area, cells, shift } = scene;
  const layout = resolveLayout(settings);
  const fmt = (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
  const moved = Math.abs(shift.x) > 1e-6 || Math.abs(shift.y) > 1e-6;
  info.innerHTML = [
    `<b>${settings.paper}</b> ${paper.w} × ${paper.h} mm`,
    settings.pageType === 'grid' ? `grid area ${area.w.toFixed(1)} × ${area.h.toFixed(1)} mm` : '',
    settings.pageType === 'grid' ? `notebook ${layout}: ${cells.cols} × ${cells.rows} whole cells` : `notebook ${layout}`,
    moved && settings.pageType === 'grid' ? `cut shifted x ${fmt(shift.x)}, y ${fmt(shift.y)} mm` : '',
    nb.fits ? '' : '<span class="warn">notebook does not fit this paper/orientation</span>',
  ].filter(Boolean).join(' · ');
}

new ResizeObserver(fit).observe(stage);
update();
