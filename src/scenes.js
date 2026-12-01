import { buildScene } from './geometry.js';
import { calendarPages, calendarContent } from './calendar.js';
import { buildColorTest } from './colortest.js';

// Every printable page for the current settings; the PDF gets one per entry.
export function pageList(s) {
  if (s.pageType === 'calendar') return calendarPages(s);
  if (s.pageType === 'colortest') return [{ kind: 'colortest', label: 'Colour & scale test' }];
  return [{ kind: 'grid', label: 'Grid' }];
}

export function buildPage(s, page) {
  if (page.kind === 'colortest') return buildColorTest(s);
  return page.kind === 'grid' ? buildScene(s) : buildScene(s, calendarContent(page), { back: page.back });
}
