import { jsPDF } from 'jspdf';

const PT_PER_MM = 72 / 25.4;

function drawScene(doc, scene) {
  doc.setLineCap('butt');
  for (const p of scene.print) {
    if (p.type === 'rect') {
      if (p.cmyk) doc.setFillColor(...p.cmyk); // ink amounts sent as-is, no RGB conversion
      else doc.setFillColor(p.fill);
      doc.rect(p.x, p.y, p.w, p.h, 'F');
    } else if (p.type === 'line') {
      doc.setDrawColor(p.color);
      doc.setLineWidth(p.width);
      doc.setLineCap(p.cap || 'butt');
      doc.setLineDashPattern(p.dash || [], 0);
      doc.line(p.x1, p.y1, p.x2, p.y2);
    } else if (p.type === 'curve') {
      doc.setDrawColor(p.color);
      doc.setLineWidth(p.width);
      doc.setLineCap(p.cap || 'butt');
      doc.setLineDashPattern(p.dash || [], 0);
      // jsPDF bezier segments are relative to the start point.
      const [x0, y0] = p.p0;
      const rel = ([px, py]) => [px - x0, py - y0];
      doc.lines([[...rel(p.c1), ...rel(p.c2), ...rel(p.p3)]], x0, y0, [1, 1], 'S', false);
    } else if (p.type === 'text') {
      doc.setFont('helvetica', p.bold ? 'bold' : 'normal');
      doc.setFontSize(p.size * PT_PER_MM);
      doc.setTextColor(p.color);
      if (!p.angle) {
        doc.text(p.text, p.x, p.y, { align: p.align, baseline: 'alphabetic' });
      } else {
        // Align rotated text ourselves: slide the start point back along the
        // baseline direction by the share of the text width the alignment needs.
        const share = { left: 0, center: 0.5, right: 1 }[p.align] ?? 0;
        const back = doc.getTextWidth(p.text) * share;
        const a = (p.angle * Math.PI) / 180;
        const x = p.x - Math.cos(a) * back;
        const y = p.y + Math.sin(a) * back; // page y points down
        doc.text(p.text, x, y, { angle: p.angle, baseline: 'alphabetic' });
      }
    }
  }
}

export function exportPdf(scenes, settings, name) {
  const doc = new jsPDF({
    unit: 'mm',
    format: settings.paper.toLowerCase(),
    orientation: settings.orientation,
    compress: true,
  });
  doc.setProperties({ title: name, creator: 'gridmaker' });
  scenes.forEach((scene, i) => {
    if (i > 0) doc.addPage(settings.paper.toLowerCase(), settings.orientation);
    drawScene(doc, scene);
  });
  doc.save(`${name}.pdf`);
}
