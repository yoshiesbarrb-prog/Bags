export const MM_PER_INCH = 25.4;

export const DEFAULT_SETTINGS = {
  unit: 'mm',
  bookWidth: 150,
  bookHeight: 220,
  bookThickness: 35,
  seamAllowance: 12,
  flapPercent: 40,
  flapStyle: 'straight',
  flapShapeDepth: 18,
  angledCornerRadius: 0,
  gussetMultiplier: 1,
  zipperEnabled: false,
  printScale: '100',
  customScale: 100,
  paperSize: 'a4',
  layoutMode: 'workspace',
  patternType: 'simple',
  showStitchLines: true,
  showAlignmentMarks: true,
  closureType: 'magnetic',
  darkMode: false,
};

export function inchesToMm(value) {
  return Number(value) * MM_PER_INCH;
}

export function mmToInches(value) {
  return Number(value) / MM_PER_INCH;
}

export function clamp(value, min, max) {
  return Math.min(Math.max(Number(value), min), max);
}

export function displayFromMm(value, unit) {
  return unit === 'in' ? Number(mmToInches(value).toFixed(2)) : Number(value.toFixed(1));
}

export function inputToMm(value, unit) {
  const numericValue = Number(value);
  return unit === 'in' ? inchesToMm(numericValue) : numericValue;
}

export function calculatePattern(settings) {
  const seam = clamp(settings.seamAllowance, 3, 40);
  const bookWidth = clamp(settings.bookWidth, 25, 600);
  const bookHeight = clamp(settings.bookHeight, 25, 700);
  const bookThickness = clamp(settings.bookThickness, 1, 250);
  const flapHeight = bookHeight * (clamp(settings.flapPercent, 20, 70) / 100);
  const bodyWidth = bookWidth + seam * 2;
  const bodyHeight = bookHeight + seam * 2;
  const flapShapeDepth = getFlapShapeDepth(settings.flapShapeDepth, bodyWidth, flapHeight);
  const angledCornerRadius = getAngledCornerRadius(settings.angledCornerRadius ?? 0, bodyWidth, flapHeight);
  const gussetDepth = bookThickness * clamp(settings.gussetMultiplier, 0.5, 2.5);
  const gussetHeight = gussetDepth + seam * 2;
  const gussetLength = bodyHeight * 2 + bodyWidth;
  const zipperAllowance = settings.zipperEnabled ? Math.max(12, seam * 1.25) : 0;
  const closureFlapY = flapHeight * 0.58;
  const closureReceiverY = seam + Math.max(18, flapHeight * 0.42);
  const strapWidth = Math.max(28, gussetDepth * 0.72);
  const strapLength = Math.max(650, bookHeight * 2.6);

  const pieces = [
    {
      id: 'front-panel',
      type: 'front',
      name: 'Front panel',
      width: bodyWidth,
      height: bodyHeight,
      metadata: { cut: 'Cut 1 outer + 1 lining', bodyWidth, bodyHeight, seam, closureReceiverY },
    },
    {
      id: 'back-flap-panel',
      type: 'backFlap',
      name: 'Back panel + fold-over flap',
      width: bodyWidth,
      height: bodyHeight + flapHeight + zipperAllowance,
      metadata: { cut: 'Cut 1 outer + 1 lining', bodyWidth, bodyHeight, flapHeight, zipperAllowance, seam, flapStyle: settings.flapStyle, flapShapeDepth, angledCornerRadius, closureFlapY },
    },
    {
      id: 'gusset-strip',
      type: 'gusset',
      name: 'Side gusset strip',
      width: gussetLength,
      height: gussetHeight,
      metadata: { cut: 'Cut 1 outer + 1 lining', gussetDepth, gussetHeight, gussetLength, frontFold: bodyHeight, bottomFold: bodyHeight + bodyWidth, seam },
    },
    {
      id: 'scale-check',
      type: 'scaleCheck',
      name: `${formatUnit(50, settings.unit)} scale check`,
      width: 50,
      height: 50,
      metadata: { cut: 'Print calibration' },
    },
  ];

  if (settings.patternType === 'crossbody') {
    pieces.push({
      id: 'crossbody-strap',
      type: 'strap',
      name: 'Crossbody strap extension',
      width: strapLength,
      height: strapWidth + seam * 2,
      metadata: { cut: 'Cut 1 long strap or piece together', strapWidth, seam },
    });
  }

  return { bookWidth, bookHeight, bookThickness, seam, flapHeight, flapShapeDepth, angledCornerRadius, bodyWidth, bodyHeight, gussetDepth, gussetHeight, gussetLength, zipperAllowance, pieces };
}

export function formatMm(value) {
  return `${Number(value.toFixed(1))} mm`;
}

export function formatUnit(value, unit) {
  if (unit === 'in') {
    return `${Number(mmToInches(value).toFixed(2))} in`;
  }

  return formatMm(value);
}

export function getFlapShapeDepth(value, bodyWidth, flapHeight) {
  return clamp(value, 0, Math.min(bodyWidth * 0.28, flapHeight * 0.45));
}

export function getAngledCornerRadius(value, bodyWidth, flapHeight) {
  return clamp(value, 0, Math.min(bodyWidth * 0.16, flapHeight * 0.28, 40));
}

export function getBackFlapCutPath(piece) {
  const { width, height, metadata } = piece;
  const scale = piece.scale ?? 1;
  const flapHeight = metadata.flapHeight * scale;
  const zipperAllowance = metadata.zipperAllowance * scale;
  const foldY = flapHeight + zipperAllowance;
  const depth = (metadata.flapShapeDepth ?? 0) * scale;
  const style = metadata.flapStyle ?? 'straight';

  if (style === 'angled') {
    const inset = Math.min(depth, width / 2 - 4);
    const radius = (metadata.angledCornerRadius ?? 0) * scale;
    return getAngledFlapPath(0, 0, width, height, foldY, inset, radius);
  }

  if (style === 'rounded') {
    const radius = Math.min(depth, width / 2, flapHeight);
    return `M ${radius} 0 L ${width - radius} 0 Q ${width} 0 ${width} ${radius} L ${width} ${height} L 0 ${height} L 0 ${radius} Q 0 0 ${radius} 0 Z`;
  }

  if (style === 'curved') {
    return getCurvedFlapPath(0, 0, width, height, foldY);
  }

  return `M 0 0 L ${width} 0 L ${width} ${height} L 0 ${height} Z`;
}

export function getBackFlapStitchPath(piece) {
  const { width, height, metadata } = piece;
  const scale = piece.scale ?? 1;
  const seam = (metadata.seam ?? 0) * scale;
  const flapHeight = metadata.flapHeight * scale;
  const zipperAllowance = metadata.zipperAllowance * scale;
  const foldY = flapHeight + zipperAllowance;
  const depth = (metadata.flapShapeDepth ?? 0) * scale;
  const style = metadata.flapStyle ?? 'straight';
  const right = width - seam;
  const bottom = height - seam;

  if (style === 'angled') {
    const cutInset = Math.min(depth, width / 2 - 4);
    const stitchInset = Math.min(cutInset + seam, width / 2 - seam - 2);
    const sideY = Math.min(foldY + seam, bottom);
    const radius = Math.max(0, (metadata.angledCornerRadius ?? 0) * scale - seam);
    return getAngledFlapPath(seam, seam, right, bottom, sideY, stitchInset - seam, radius);
  }

  if (style === 'rounded') {
    const cutRadius = Math.min(depth, width / 2, flapHeight);
    const radius = Math.max(0, Math.min(cutRadius - seam, width / 2 - seam, flapHeight - seam));
    return `M ${seam + radius} ${seam} L ${right - radius} ${seam} Q ${right} ${seam} ${right} ${seam + radius} L ${right} ${bottom} L ${seam} ${bottom} L ${seam} ${seam + radius} Q ${seam} ${seam} ${seam + radius} ${seam} Z`;
  }

  if (style === 'curved') {
    return getCurvedFlapPath(seam, seam, width - seam, bottom, Math.min(foldY + seam, bottom));
  }

  return `M ${seam} ${seam} L ${right} ${seam} L ${right} ${bottom} L ${seam} ${bottom} Z`;
}

function getCurvedFlapPath(left, top, right, bottom, sideY) {
  const centerX = (left + right) / 2;
  const radiusX = (right - left) / 2;
  const radiusY = Math.max(1, sideY - top);
  const kappa = 0.5522847498;

  return [
    `M ${left} ${sideY}`,
    `C ${left} ${sideY - radiusY * kappa} ${centerX - radiusX * kappa} ${top} ${centerX} ${top}`,
    `C ${centerX + radiusX * kappa} ${top} ${right} ${sideY - radiusY * kappa} ${right} ${sideY}`,
    `L ${right} ${bottom}`,
    `L ${left} ${bottom}`,
    'Z',
  ].join(' ');
}

export function getBackFlapPdfPoints(piece, metrics) {
  const scale = piece.scale ?? 1;
  const flapHeight = piece.metadata.flapHeight * scale * metrics.renderScale;
  const zipperAllowance = piece.metadata.zipperAllowance * scale * metrics.renderScale;
  const foldTop = metrics.top + flapHeight + zipperAllowance;
  const depth = (piece.metadata.flapShapeDepth ?? 0) * scale * metrics.renderScale;
  const style = piece.metadata.flapStyle ?? 'straight';

  if (style === 'angled') {
    const inset = Math.min(depth, metrics.width / 2 - 4);
    return [
      [metrics.left + inset, metrics.top],
      [metrics.left + metrics.width - inset, metrics.top],
      [metrics.left + metrics.width, foldTop],
      [metrics.left + metrics.width, metrics.top + metrics.height],
      [metrics.left, metrics.top + metrics.height],
      [metrics.left, foldTop],
    ];
  }

  return [
    [metrics.left, metrics.top],
    [metrics.left + metrics.width, metrics.top],
    [metrics.left + metrics.width, metrics.top + metrics.height],
    [metrics.left, metrics.top + metrics.height],
  ];
}

export function getBackFlapPdfStitchPoints(piece, metrics, seam) {
  const scale = piece.scale ?? 1;
  const flapHeight = piece.metadata.flapHeight * scale * metrics.renderScale;
  const zipperAllowance = piece.metadata.zipperAllowance * scale * metrics.renderScale;
  const foldTop = metrics.top + flapHeight + zipperAllowance;
  const depth = (piece.metadata.flapShapeDepth ?? 0) * scale * metrics.renderScale;
  const style = piece.metadata.flapStyle ?? 'straight';
  const left = metrics.left + seam;
  const right = metrics.left + metrics.width - seam;
  const top = metrics.top + seam;
  const bottom = metrics.top + metrics.height - seam;

  if (style === 'angled') {
    const cutInset = Math.min(depth, metrics.width / 2 - 4);
    const stitchInset = Math.min(cutInset + seam, metrics.width / 2 - seam - 2);
    const sideTop = Math.min(foldTop + seam, bottom);
    return [
      [metrics.left + stitchInset, top],
      [metrics.left + metrics.width - stitchInset, top],
      [right, sideTop],
      [right, bottom],
      [left, bottom],
      [left, sideTop],
    ];
  }

  return [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ];
}

function getAngledFlapPath(left, top, right, bottom, sideY, inset, radius) {
  const points = [
    [left + inset, top],
    [right - inset, top],
    [right, sideY],
    [right, bottom],
    [left, bottom],
    [left, sideY],
  ];

  return getRoundedPolygonPath(points, radius, [0, 1, 2, 5]);
}

function getRoundedPolygonPath(points, radius, roundedIndexes) {
  const rounded = new Set(roundedIndexes);

  if (radius <= 0) {
    return `${points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point[0]} ${point[1]}`).join(' ')} Z`;
  }

  const commands = [];
  points.forEach((point, index) => {
    if (!rounded.has(index)) {
      commands.push(`${commands.length === 0 ? 'M' : 'L'} ${point[0]} ${point[1]}`);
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
      commands.push(`${commands.length === 0 ? 'M' : 'L'} ${point[0]} ${point[1]}`);
      return;
    }

    const start = [point[0] + (previousVector[0] / previousLength) * distance, point[1] + (previousVector[1] / previousLength) * distance];
    const end = [point[0] + (nextVector[0] / nextLength) * distance, point[1] + (nextVector[1] / nextLength) * distance];
    commands.push(`${commands.length === 0 ? 'M' : 'L'} ${start[0]} ${start[1]}`);
    commands.push(`Q ${point[0]} ${point[1]} ${end[0]} ${end[1]}`);
  });

  return `${commands.join(' ')} Z`;
}