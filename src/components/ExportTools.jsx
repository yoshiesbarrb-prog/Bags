import { jsPDF } from 'jspdf';
import { formatUnit, getBackFlapPdfPoints, getBackFlapPdfStitchPoints } from '../utils/geometry';

export default function ExportTools({ layout, pattern, settings, onPrint }) {
  function downloadSvg() {
    const svgElement = document.querySelector('.pattern-svg');
    if (!svgElement) return;

    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(svgElement);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `fold-over-bag-pattern-${Date.now()}.svg`);
  }

  function exportPdf() {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: settings.paperSize === 'a3' ? 'a3' : 'a4' });
    drawPatternPdf(pdf, layout, settings);
    const blob = pdf.output('blob');
    downloadBlob(blob, `fold-over-bag-pattern-${Date.now()}.pdf`);
  }

  return (
    <div className="export-tools">
      <div>
        <p className="eyebrow">Output</p>
        <h2>Export pattern</h2>
      </div>
      <button type="button" onClick={downloadSvg}>Download SVG</button>
      <button type="button" onClick={onPrint}>Print</button>
      <button type="button" onClick={exportPdf}>Export PDF</button>
      <div className="export-note">
        <dl>
          <div><dt>Unit engine</dt><dd>mm</dd></div>
          <div><dt>Display unit</dt><dd>{settings.unit}</dd></div>
          <div><dt>Seam</dt><dd>{formatUnit(pattern.seam, settings.unit)}</dd></div>
          <div><dt>Zipper</dt><dd>{settings.zipperEnabled ? 'enabled' : 'off'}</dd></div>
        </dl>
      </div>
    </div>
  );
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function drawPatternPdf(pdf, layout, settings) {
  if (layout.mode === 'a4') {
    layout.pages.forEach((page, pageIndex) => {
      if (pageIndex > 0) pdf.addPage();
      drawPageFrame(pdf, page.number);
      layout.pieces
        .filter((piece) => piece.page === page.number)
        .forEach((piece) => drawPiece(pdf, piece, settings, { pageTop: page.y, renderScale: 1, leftOffset: 0, topOffset: 0 }));
    });
    return;
  }

  const renderScale = Math.min(1, 190 / layout.width, 277 / layout.height);
  drawPageFrame(pdf, 1);
  layout.pieces.forEach((piece) => drawPiece(pdf, piece, settings, { pageTop: 0, renderScale, leftOffset: 10, topOffset: 10 }));
}

function drawPageFrame(pdf, pageNumber) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pdf.setDrawColor(205, 211, 207);
  pdf.setLineWidth(0.25);
  pdf.rect(5, 5, pageWidth - 10, pageHeight - 10);
  pdf.setTextColor(95, 110, 103);
  pdf.setFontSize(7);
  pdf.text(`${pageWidth > 250 ? 'A3' : 'A4'} page ${pageNumber}`, 10, pageHeight - 8);
}

function drawPiece(pdf, piece, settings, context) {
  const renderScale = context.renderScale;
  const pieceScale = piece.scale ?? 1;
  const left = context.leftOffset + piece.x * renderScale;
  const top = context.topOffset + (piece.y - context.pageTop) * renderScale;
  const width = piece.width * renderScale;
  const height = piece.height * renderScale;
  const seam = (piece.metadata.seam ?? 0) * pieceScale * renderScale;

  drawCutOutline(pdf, piece, { left, top, width, height, renderScale, pieceScale });

  if (settings.showStitchLines && seam > 0 && width > seam * 2 && height > seam * 2) {
    drawStitchOutline(pdf, piece, { left, top, width, height, renderScale, pieceScale }, seam);
  }

  if (settings.showAlignmentMarks) {
    drawAlignmentMarks(pdf, piece, { left, top, width, height, renderScale, pieceScale });
  }

  if (settings.closureType !== 'none') {
    drawClosureMark(pdf, piece, settings, { left, top, width, height, renderScale, pieceScale });
  }

  drawPieceDetails(pdf, piece, settings, { left, top, width, height, renderScale, pieceScale });
  pdf.setLineDashPattern([], 0);
  pdf.setTextColor(23, 32, 38);
  pdf.setFontSize(6);
  pdf.text(piece.name, left + 3, top + 7, { maxWidth: Math.max(24, width - 6) });
  pdf.setFontSize(4.5);
  pdf.text(piece.metadata.cut, left + 3, top + 12, { maxWidth: Math.max(24, width - 6) });
  pdf.text(`${formatPdfDimension(piece.originalWidth ?? piece.width, settings.unit)} x ${formatPdfDimension(piece.originalHeight ?? piece.height, settings.unit)}`, left + 3, top + height - 3);
}

function drawPieceDetails(pdf, piece, settings, metrics) {
  if (piece.type === 'backFlap') {
    const bodyHeight = piece.metadata.bodyHeight * metrics.pieceScale * metrics.renderScale;
    const flapHeight = piece.metadata.flapHeight * metrics.pieceScale * metrics.renderScale;
    const zipperAllowance = piece.metadata.zipperAllowance * metrics.pieceScale * metrics.renderScale;
    const foldTop = metrics.top + flapHeight + zipperAllowance;

    drawDashedLine(pdf, metrics.left, foldTop, metrics.left + metrics.width, foldTop, [1.5, 1.2], [209, 122, 34]);
    drawPdfLabel(pdf, 'fold line', metrics.left + 3, foldTop - 2);
    if (settings.zipperEnabled) {
      const zipperTop = metrics.top + flapHeight;
      drawDashedLine(pdf, metrics.left, zipperTop, metrics.left + metrics.width, zipperTop, [2, 1, 0.5, 1], [155, 63, 92]);
      drawPdfLabel(pdf, 'zipper seam under flap', metrics.left + 3, zipperTop - 2);
    }
    drawSolidLine(pdf, metrics.left + metrics.width / 2, foldTop + 5, metrics.left + metrics.width / 2, foldTop + bodyHeight - 5, [69, 108, 147]);
    return;
  }

  if (piece.type === 'gusset') {
    const frontFold = metrics.left + piece.metadata.frontFold * metrics.pieceScale * metrics.renderScale;
    const bottomFold = metrics.left + piece.metadata.bottomFold * metrics.pieceScale * metrics.renderScale;
    drawDashedLine(pdf, frontFold, metrics.top, frontFold, metrics.top + metrics.height, [1.5, 1.2], [209, 122, 34]);
    drawDashedLine(pdf, bottomFold, metrics.top, bottomFold, metrics.top + metrics.height, [1.5, 1.2], [209, 122, 34]);
    drawPdfLabel(pdf, 'side fold', frontFold + 2, metrics.top + 5);
    drawPdfLabel(pdf, 'bottom fold', bottomFold + 2, metrics.top + 5);
    drawSolidLine(pdf, metrics.left + 5, metrics.top + metrics.height / 2, metrics.left + metrics.width - 5, metrics.top + metrics.height / 2, [69, 108, 147]);
    return;
  }

  if (piece.type === 'scaleCheck') {
    drawDashedLine(pdf, metrics.left, metrics.top + metrics.height / 2, metrics.left + metrics.width, metrics.top + metrics.height / 2, [1.5, 1.2], [209, 122, 34]);
    drawDashedLine(pdf, metrics.left + metrics.width / 2, metrics.top, metrics.left + metrics.width / 2, metrics.top + metrics.height, [1.5, 1.2], [209, 122, 34]);
    return;
  }

  drawSolidLine(pdf, metrics.left + metrics.width / 2, metrics.top + 5, metrics.left + metrics.width / 2, metrics.top + metrics.height - 5, [69, 108, 147]);
}

function drawCutOutline(pdf, piece, metrics) {
  pdf.setLineDashPattern([], 0);
  pdf.setDrawColor(23, 32, 38);
  pdf.setFillColor(230, 245, 239);
  pdf.setLineWidth(0.35);

  if (piece.type === 'backFlap') {
    if (piece.metadata.flapStyle === 'angled' && piece.metadata.angledCornerRadius > 0) {
      drawAngledBackFlap(pdf, piece, metrics);
      return;
    }

    if (piece.metadata.flapStyle === 'curved') {
      drawCurvedBackFlap(pdf, piece, metrics);
      return;
    }

    if (piece.metadata.flapStyle === 'rounded') {
      drawRoundedBackFlap(pdf, piece, metrics);
      return;
    }

    const points = getBackFlapPdfPoints(piece, metrics);
    pdf.lines(points.slice(1).map((point, index) => [point[0] - points[index][0], point[1] - points[index][1]]), points[0][0], points[0][1], [1, 1], 'FD', true);
    return;
  }

  pdf.rect(metrics.left, metrics.top, metrics.width, metrics.height, 'FD');
}

function drawStitchOutline(pdf, piece, metrics, seam) {
  pdf.setDrawColor(47, 125, 104);
  pdf.setLineWidth(0.25);
  pdf.setLineDashPattern([2, 1.4], 0);

  if (piece.type === 'backFlap') {
    if (piece.metadata.flapStyle === 'angled' && piece.metadata.angledCornerRadius > 0) {
      drawAngledBackFlap(pdf, piece, metrics, 'S', seam);
      return;
    }

    if (piece.metadata.flapStyle === 'curved') {
      drawCurvedBackFlap(pdf, piece, metrics, 'S', seam);
      return;
    }

    if (piece.metadata.flapStyle === 'rounded') {
      drawRoundedBackFlap(pdf, piece, insetMetrics(metrics, seam), 'S', seam);
      return;
    }

    const points = getBackFlapPdfStitchPoints(piece, metrics, seam);
    pdf.lines(points.slice(1).map((point, index) => [point[0] - points[index][0], point[1] - points[index][1]]), points[0][0], points[0][1], [1, 1], 'S', true);
    return;
  }

  pdf.rect(metrics.left + seam, metrics.top + seam, metrics.width - seam * 2, metrics.height - seam * 2);
}

function insetMetrics(metrics, seam) {
  return {
    ...metrics,
    left: metrics.left + seam,
    top: metrics.top + seam,
    width: metrics.width - seam * 2,
    height: metrics.height - seam * 2,
  };
}

function drawRoundedBackFlap(pdf, piece, metrics, operation = 'FD', radiusInset = 0) {
  const scale = piece.scale ?? 1;
  const radius = Math.max(0, Math.min((piece.metadata.flapShapeDepth ?? 0) * scale * metrics.renderScale - radiusInset, metrics.width / 2, piece.metadata.flapHeight * scale * metrics.renderScale - radiusInset));
  const kappa = 0.5522847498;
  const right = metrics.left + metrics.width;
  const bottom = metrics.top + metrics.height;

  pdf.path([
    { op: 'm', c: [metrics.left + radius, metrics.top] },
    { op: 'l', c: [right - radius, metrics.top] },
    { op: 'c', c: [right - radius + radius * kappa, metrics.top, right, metrics.top + radius - radius * kappa, right, metrics.top + radius] },
    { op: 'l', c: [right, bottom] },
    { op: 'l', c: [metrics.left, bottom] },
    { op: 'l', c: [metrics.left, metrics.top + radius] },
    { op: 'c', c: [metrics.left, metrics.top + radius - radius * kappa, metrics.left + radius - radius * kappa, metrics.top, metrics.left + radius, metrics.top] },
    { op: 'h', c: [] },
  ], operation);
}

function drawAngledBackFlap(pdf, piece, metrics, operation = 'FD', inset = 0) {
  const scale = piece.scale ?? 1;
  const flapHeight = piece.metadata.flapHeight * scale * metrics.renderScale;
  const zipperAllowance = piece.metadata.zipperAllowance * scale * metrics.renderScale;
  const depth = (piece.metadata.flapShapeDepth ?? 0) * scale * metrics.renderScale;
  const cornerRadius = Math.max(0, (piece.metadata.angledCornerRadius ?? 0) * scale * metrics.renderScale - inset);
  const left = metrics.left + inset;
  const right = metrics.left + metrics.width - inset;
  const top = metrics.top + inset;
  const bottom = metrics.top + metrics.height - inset;
  const sideTop = Math.min(metrics.top + flapHeight + zipperAllowance + inset, bottom);
  const cutInset = Math.min(depth, metrics.width / 2 - 4 * metrics.renderScale);
  const topInset = inset > 0 ? Math.min(cutInset + inset, metrics.width / 2 - inset - 2 * metrics.renderScale) : cutInset;

  drawRoundedPolygon(pdf, [
    [metrics.left + topInset, top],
    [metrics.left + metrics.width - topInset, top],
    [right, sideTop],
    [right, bottom],
    [left, bottom],
    [left, sideTop],
  ], cornerRadius, [0, 1, 2, 5], operation);
}

function drawRoundedPolygon(pdf, points, radius, roundedIndexes, operation) {
  const rounded = new Set(roundedIndexes);
  const ops = [];

  points.forEach((point, index) => {
    if (!rounded.has(index) || radius <= 0) {
      ops.push({ op: ops.length === 0 ? 'm' : 'l', c: point });
      return;
    }

    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    const previousVector = [previous[0] - point[0], previous[1] - point[1]];
    const nextVector = [next[0] - point[0], next[1] - point[1]];
    const previousLength = Math.hypot(previousVector[0], previousVector[1]);
    const nextLength = Math.hypot(nextVector[0], nextVector[1]);
    const distance = Math.min(radius, previousLength / 2, nextLength / 2);

    if (distance <= 0) {
      ops.push({ op: ops.length === 0 ? 'm' : 'l', c: point });
      return;
    }

    const start = [point[0] + (previousVector[0] / previousLength) * distance, point[1] + (previousVector[1] / previousLength) * distance];
    const end = [point[0] + (nextVector[0] / nextLength) * distance, point[1] + (nextVector[1] / nextLength) * distance];
    const control1 = [start[0] + (point[0] - start[0]) * (2 / 3), start[1] + (point[1] - start[1]) * (2 / 3)];
    const control2 = [end[0] + (point[0] - end[0]) * (2 / 3), end[1] + (point[1] - end[1]) * (2 / 3)];
    ops.push({ op: ops.length === 0 ? 'm' : 'l', c: start });
    ops.push({ op: 'c', c: [control1[0], control1[1], control2[0], control2[1], end[0], end[1]] });
  });

  ops.push({ op: 'h', c: [] });
  pdf.path(ops, operation);
}

function drawCurvedBackFlap(pdf, piece, metrics, operation = 'FD', inset = 0) {
  const scale = piece.scale ?? 1;
  const flapHeight = piece.metadata.flapHeight * scale * metrics.renderScale;
  const zipperAllowance = piece.metadata.zipperAllowance * scale * metrics.renderScale;
  const left = metrics.left + inset;
  const right = metrics.left + metrics.width - inset;
  const top = metrics.top + inset;
  const bottom = metrics.top + metrics.height - inset;
  const sideTop = Math.min(metrics.top + flapHeight + zipperAllowance + inset, bottom);
  const centerX = (left + right) / 2;
  const radiusX = (right - left) / 2;
  const radiusY = Math.max(1, sideTop - top);
  const kappa = 0.5522847498;

  pdf.path([
    { op: 'm', c: [left, sideTop] },
    { op: 'c', c: [left, sideTop - radiusY * kappa, centerX - radiusX * kappa, top, centerX, top] },
    { op: 'c', c: [centerX + radiusX * kappa, top, right, sideTop - radiusY * kappa, right, sideTop] },
    { op: 'l', c: [right, bottom] },
    { op: 'l', c: [left, bottom] },
    { op: 'h', c: [] },
  ], operation);
}

function drawAlignmentMarks(pdf, piece, metrics) {
  const size = 5 * metrics.pieceScale * metrics.renderScale;

  pdf.setDrawColor(23, 32, 38);
  pdf.setLineDashPattern([], 0);
  pdf.setLineWidth(0.3);

  if (piece.type === 'front') {
    drawPdfNotch(pdf, metrics.left + metrics.width / 2, metrics.top, size, 'down');
    drawPdfNotch(pdf, metrics.left + metrics.width / 2, metrics.top + metrics.height, size, 'up');
    drawPdfNotch(pdf, metrics.left, metrics.top + metrics.height / 2, size, 'right');
    drawPdfNotch(pdf, metrics.left + metrics.width, metrics.top + metrics.height / 2, size, 'left');
    return;
  }

  if (piece.type === 'backFlap') {
    const foldTop = metrics.top + (piece.metadata.flapHeight + piece.metadata.zipperAllowance) * metrics.pieceScale * metrics.renderScale;
    drawPdfNotch(pdf, metrics.left + metrics.width / 2, foldTop, size, 'down');
    drawPdfNotch(pdf, metrics.left + metrics.width / 2, metrics.top + metrics.height, size, 'up');
    drawPdfNotch(pdf, metrics.left, foldTop + (metrics.top + metrics.height - foldTop) / 2, size, 'right');
    drawPdfNotch(pdf, metrics.left + metrics.width, foldTop + (metrics.top + metrics.height - foldTop) / 2, size, 'left');
    return;
  }

  if (piece.type === 'gusset') {
    const frontFold = metrics.left + piece.metadata.frontFold * metrics.pieceScale * metrics.renderScale;
    const bottomFold = metrics.left + piece.metadata.bottomFold * metrics.pieceScale * metrics.renderScale;
    drawPdfNotch(pdf, frontFold, metrics.top, size, 'down');
    drawPdfNotch(pdf, frontFold, metrics.top + metrics.height, size, 'up');
    drawPdfNotch(pdf, bottomFold, metrics.top, size, 'down');
    drawPdfNotch(pdf, bottomFold, metrics.top + metrics.height, size, 'up');
  }
}

function drawPdfNotch(pdf, x, y, size, direction) {
  const points = {
    down: [[x - size, y], [x, y + size], [x + size, y]],
    up: [[x - size, y], [x, y - size], [x + size, y]],
    right: [[x, y - size], [x + size, y], [x, y + size]],
    left: [[x, y - size], [x - size, y], [x, y + size]],
  }[direction];

  pdf.lines(points.slice(1).map((point, index) => [point[0] - points[index][0], point[1] - points[index][1]]), points[0][0], points[0][1]);
}

function drawClosureMark(pdf, piece, settings, metrics) {
  const y = getClosureTop(piece, metrics);
  if (y === null) return;

  const x = metrics.left + metrics.width / 2;
  const size = 6 * metrics.pieceScale * metrics.renderScale;

  pdf.setDrawColor(155, 63, 92);
  pdf.setLineDashPattern([], 0);
  pdf.setLineWidth(0.25);

  if (settings.closureType === 'velcro') {
    pdf.rect(x - size * 1.5, y - size, size * 3, size * 2);
  } else {
    pdf.circle(x, y, settings.closureType === 'button' ? size * 0.75 : size * 0.55);
    pdf.line(x - size, y, x + size, y);
    pdf.line(x, y - size, x, y + size);
  }

  drawPdfLabel(pdf, piece.type === 'front' ? 'closure receiver' : 'closure mark', x + size, y - size * 0.8);
}

function getClosureTop(piece, metrics) {
  if (piece.type === 'front') {
    return metrics.top + piece.metadata.closureReceiverY * metrics.pieceScale * metrics.renderScale;
  }

  if (piece.type === 'backFlap') {
    return metrics.top + piece.metadata.closureFlapY * metrics.pieceScale * metrics.renderScale;
  }

  return null;
}

function drawDashedLine(pdf, startLeft, startTop, endLeft, endTop, dashPattern, color) {
  pdf.setDrawColor(...color);
  pdf.setLineWidth(0.25);
  pdf.setLineDashPattern(dashPattern, 0);
  pdf.line(startLeft, startTop, endLeft, endTop);
}

function drawSolidLine(pdf, startLeft, startTop, endLeft, endTop, color) {
  pdf.setDrawColor(...color);
  pdf.setLineWidth(0.25);
  pdf.setLineDashPattern([], 0);
  pdf.line(startLeft, startTop, endLeft, endTop);
}

function drawPdfLabel(pdf, label, left, top) {
  pdf.setTextColor(23, 32, 38);
  pdf.setFontSize(4.5);
  pdf.text(label, left, top);
}

function formatPdfDimension(value, unit) {
  return formatUnit(value, unit);
}