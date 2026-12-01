# gridmaker

Design printable inserts for a paper notebook (grid paper, monthly and weekly
calendars), preview them live, and export **true-to-scale PDFs**. A 3 mm grid
measures 3 mm on paper.

Built for a Kokuyo sketchbook with an unusual page size (about 89 × 159 mm):
print on A5 or A4, cut along the guides, and slip the page in. The page
size is configurable, so it works for any notebook.

![gridmaker showing a turned monthly calendar](docs/screenshot.png)

## Features

- **Grid pages:** cell size, line width, major lines every N cells,
  colours. The cut can be nudged so the page holds the most whole cells.
- **Calendars**
  - Month as a box grid or a one-line-per-day list.
  - Weeks as day boxes or an hourly timeline.
  - Upright, or turned sideways so the days run along the long edge.
  - Split a month across the front and back of one sheet, for duplex printing.
  - Optional ruled lines or a grid inside the boxes, and weekend shading.
- **Sheet & cut** (shared by every page type)
  - A5 or A4, single page or two-page spread that folds in half.
  - Dashed, dotted or corner cut guides, and rounded-corner guides.
  - A preview overlay showing what gets cut away.
- **Colour & scale test sheet:** rulers and CMYK vs RGB ink patches to
  check a printer before printing for real.
- **Bookmarkable:** the whole setup lives in the URL. Browser Back and
  Forward work as undo and redo, and presets give one-click setups.

## Run it

Needs Node.js. Everything runs locally in the browser; no server, no network.

```sh
npm install
npm run dev
```

Then open http://localhost:5173.

## Printing

- Print at **Actual size / 100%**. Turn off "Fit to page" or "Shrink to
  printable area", or the sizes won't be true.
- Set the print dialog's paper size to the paper actually in the tray.
- For front & back calendars, print double-sided and **flip on long edge**.
- Very pale colours can print with the wrong tint (weak yellow ink is
  common). Print the **Test** page to see what your printer does with them.

## Licence

[MIT](LICENSE)
