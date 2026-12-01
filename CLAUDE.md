# gridmaker

Offline tool for designing printable notebook inserts (grid paper, calendars)
for a Kokuyo sketchbook, previewed live and exported as true-to-scale PDFs.
Pages are printed on A5 (or A4) and cut down to the notebook page. The
original brief is in `context.txt`.

## Run

```sh
npm install
npm run dev        # http://localhost:5173
```

Everything runs in the browser (Vite + vanilla JS + jsPDF). There is no
server and no network use at runtime.

`package-lock.json` is gitignored: it pins an internal registry. Don't commit it.

## Architecture

All geometry is in **millimetres**. A page is a *scene*: a list of primitives
(`rect`, `line`, `curve`, `text`) that both renderers draw, so the preview and
the PDF always match.

| File | Role |
|---|---|
| `src/geometry.js` | `DEFAULTS` (every setting), paper/notebook rects, `buildScene(s, content, opts)`: background, page body, cut guides, rounded corners, preview overlay |
| `src/calendar.js` | Calendar pages (month box grid / day list, week boxes / timeline). Turned layouts are drawn in a rotated virtual frame, then mapped onto the page |
| `src/colortest.js` | Colour & scale test sheet (rulers, CMYK vs RGB ink patches, preset strengths) |
| `src/scenes.js` | `pageList(s)` / `buildPage(s, page)`: dispatch by `pageType` |
| `src/render-svg.js`, `src/render-pdf.js` | Draw a scene as SVG (preview) or into jsPDF (export) |
| `src/url-state.js` | Whole app state ⇄ URL hash (bookmarkable) |
| `src/presets.js` | One-click named setups |
| `src/main.js` | UI binding, history/undo, pager, export |
| `index.html` | Left panel: page-type settings. Right panel: shared "Sheet & cut" |

### Conventions

- **New setting:** add it to `DEFAULTS` (its type drives URL parsing), then
  add a control with `data-key="<name>"`. Use `data-show="key=a|b;other!=c"`
  for conditional visibility. Swatches use `data-swatch`, the value `none` means
  no colour.
- **New page type:** add a generator, register it in `scenes.js`, add a
  button to the `pageType` switch and a `data-show="pageType=..."` section.
- **Layout rule** (the user's preference): split content so boxes come out
  as close to square as possible (`squareness()` in `calendar.js`).
- **State and history:** each setting change pushes a browser history entry,
  with edits under a second apart merged into one, so Back works as undo.
  Reset always pushes. Paging only replaces.
- **Presets** list every setting they depend on in full, and never the month.

## Verifying changes

Check output visually; don't just syntax-check. The pattern used so far:

- Build scenes in Node by importing `src/scenes.js` and drawing them with
  `jspdf/dist/jspdf.node.min.js`. Then rasterise with
  `sips -s format png file.pdf --out file.png` (one page per PDF) and look at
  the PNG.
- For the UI, use headless Chrome:
  `--headless=new --screenshot=… "http://localhost:5173/#<state>"`. State can
  be passed in the URL hash. For interaction tests, drive Chrome through
  `--remote-debugging-port` using Node's built-in `WebSocket`.

## Printing facts (learned from test prints)

- Print at **Actual size / 100%**. The printer is confirmed true to scale (a
  100 mm ruler measures 100 mm).
- The notebook page as cut is about **89 × 159 mm** (the paper is sold as 91 × 160).
- Pale tints print badly on the user's printer. Yellow ink only shows from
  about 50%, so tints with little yellow come out bluish. The weekend presets
  are about 3× the original tints. Backgrounds default to `none`.
- Lines thinner than about 0.1 mm are risky. Calendar lines are 0.15 mm, cut
  guides 0.2 mm.
