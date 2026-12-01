const NS = 'http://www.w3.org/2000/svg';

function el(name, attrs = {}) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

export function renderSvg(svg, scene) {
  const { paper, print, guide } = scene;
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${paper.w} ${paper.h}`);
  svg.dataset.w = paper.w;
  svg.dataset.h = paper.h;

  svg.append(el('rect', { x: 0, y: 0, width: paper.w, height: paper.h, fill: '#fff' }));

  for (const p of print) {
    if (p.type === 'rect') {
      svg.append(el('rect', { x: p.x, y: p.y, width: p.w, height: p.h, fill: p.fill }));
    } else if (p.type === 'line') {
      svg.append(el('line', {
        x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2,
        stroke: p.color, 'stroke-width': p.width,
        'stroke-linecap': p.cap || 'butt',
        ...(p.dash ? { 'stroke-dasharray': p.dash.join(' ') } : {}),
      }));
    } else if (p.type === 'text') {
      const t = el('text', {
        x: p.x, y: p.y, fill: p.color, 'font-size': p.size,
        'font-family': 'Helvetica, Arial, sans-serif',
        'font-weight': p.bold ? 'bold' : 'normal',
        'text-anchor': { left: 'start', center: 'middle', right: 'end' }[p.align],
        // p.angle is counter-clockwise; SVG rotates clockwise (y points down).
        ...(p.angle ? { transform: `rotate(${-p.angle} ${p.x} ${p.y})` } : {}),
      });
      t.textContent = p.text;
      svg.append(t);
    } else if (p.type === 'curve') {
      const d = `M${p.p0} C${p.c1} ${p.c2} ${p.p3}`;
      svg.append(el('path', {
        d, fill: 'none', stroke: p.color, 'stroke-width': p.width,
        'stroke-linecap': p.cap || 'butt',
        ...(p.dash ? { 'stroke-dasharray': p.dash.join(' ') } : {}),
      }));
    }
  }

  for (const g of guide) {
    if (g.type === 'margin') {
      svg.append(el('rect', {
        x: g.x, y: g.y, width: g.w, height: g.h, fill: 'none',
        stroke: '#c0c0c0', 'stroke-width': 0.2, 'stroke-dasharray': '1 1',
      }));
    } else if (g.type === 'waste') {
      const { paper: P, nb } = g;
      const d = `M0 0H${P.w}V${P.h}H0Z M${nb.x} ${nb.y}V${nb.y + nb.h}H${nb.x + nb.w}V${nb.y}Z`;
      svg.append(el('path', { d, fill: 'rgba(220, 60, 60, 0.12)', 'fill-rule': 'evenodd' }));
    } else if (g.type === 'notebook') {
      svg.append(el('rect', {
        x: g.x, y: g.y, width: g.w, height: g.h, fill: 'none',
        stroke: '#d9363e', 'stroke-width': 0.4, 'stroke-dasharray': '2 1',
      }));
      const label = el('text', {
        x: g.x + g.w / 2, y: g.y - 2, 'text-anchor': 'middle',
        'font-size': 3, fill: '#d9363e', 'font-family': 'system-ui, sans-serif',
      });
      label.textContent = `${g.w} × ${g.h} mm${g.spread ? ' (spread)' : ''}`;
      svg.append(label);
    } else if (g.type === 'fold') {
      svg.append(el('line', {
        x1: g.x, y1: g.y1, x2: g.x, y2: g.y2,
        stroke: '#d9363e', 'stroke-width': 0.3, 'stroke-dasharray': '0.8 0.8',
      }));
    }
  }
}
