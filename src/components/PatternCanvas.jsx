import { formatUnit, getBackFlapCutPath, getBackFlapStitchPath } from '../utils/geometry';

export function PatternSvg({ layout, settings, includeBackground = true }) {
  return (
    <svg className="pattern-svg" xmlns="http://www.w3.org/2000/svg" viewBox={layout.viewBox} width="100%" height="100%">
      <defs>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.35" opacity="0.18" />
        </pattern>
      </defs>
      {includeBackground && <rect x="0" y="0" width={layout.width} height={layout.height} fill="url(#grid)" className="grid-fill" />}
      {layout.pages.map((page) => (
        <g key={page.number} className="page-sheet">
          <rect x={page.x} y={page.y} width={page.width} height={page.height} rx="1.5" />
          <text x={page.x + 8} y={page.y + page.height - 11}>{layout.paper?.name ?? 'A4'} page {page.number}</text>
        </g>
      ))}
      {layout.pieces.map((piece) => <PatternPiece key={piece.id} piece={piece} settings={settings} />)}
    </svg>
  );
}

export default function PatternCanvas({ layout, pattern, settings }) {
  return (
    <main className="canvas-shell">
      <div className="canvas-toolbar">
        <div>
          <p className="eyebrow">Live SVG preview</p>
          <h2>{layout.mode === 'a4' ? `Print-ready ${layout.paper?.name ?? 'A4'} layout (${settings.unit})` : `Pattern workspace (${settings.unit})`}</h2>
        </div>
        <div className="stats-grid">
          <span>Body {formatUnit(pattern.bodyWidth, settings.unit)} x {formatUnit(pattern.bodyHeight, settings.unit)}</span>
          <span>Flap {formatUnit(pattern.flapHeight, settings.unit)}</span>
          <span>Gusset depth {formatUnit(pattern.gussetDepth, settings.unit)}</span>
        </div>
      </div>
      <div className="svg-frame">
        <PatternSvg layout={layout} settings={settings} />
      </div>
      <PrintPages layout={layout} settings={settings} />
    </main>
  );
}

function PrintPages({ layout, settings }) {
  if (layout.mode !== 'a4' || layout.pages.length === 0) {
    return null;
  }

  return (
    <div className="print-pages" aria-hidden="true">
      {layout.pages.map((page) => (
        <svg key={page.number} className="print-page-svg" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${page.width} ${page.height}`} width={`${page.width}mm`} height={`${page.height}mm`} style={{ '--paper-width': `${page.width}mm`, '--paper-height': `${page.height}mm` }}>
          <rect className="print-page-background" x="0" y="0" width={page.width} height={page.height} />
          <text className="print-page-label" x="8" y={page.height - 11}>{layout.paper?.name ?? 'A4'} page {page.number}</text>
          {layout.pieces
            .filter((piece) => piece.page === page.number)
            .map((piece) => <PatternPiece key={piece.id} piece={{ ...piece, y: piece.y - page.y }} settings={settings} />)}
        </svg>
      ))}
    </div>
  );
}

function PatternPiece({ piece, settings }) {
  const { x, y, width, height, metadata } = piece;
  const seam = (metadata.seam ?? 0) * (piece.scale ?? 1);

  if (piece.type === 'scaleCheck') {
    return <ScaleCheck piece={piece} settings={settings} />;
  }

  return (
    <g className={`pattern-piece ${piece.type}`} transform={`translate(${x} ${y})`}>
      {piece.type === 'backFlap' ? <path className="cut-line" d={getBackFlapCutPath(piece)} /> : <rect className="cut-line" x="0" y="0" width={width} height={height} />}
      {settings.showStitchLines && seam > 0 && width > seam * 2 && height > seam * 2 && (
        piece.type === 'backFlap'
          ? <path className="stitch-line" d={getBackFlapStitchPath(piece)} />
          : <rect className="stitch-line" x={seam} y={seam} width={width - seam * 2} height={height - seam * 2} />
      )}
      {renderPieceDetails(piece, settings)}
      {settings.showAlignmentMarks && <AlignmentMarks piece={piece} />}
      {settings.closureType !== 'none' && <ClosureMarks piece={piece} settings={settings} />}
      <text className="piece-title" x={Math.min(12, width * 0.08)} y={Math.min(18, height * 0.22)}>{piece.name}</text>
      <text className="piece-subtitle" x={Math.min(12, width * 0.08)} y={Math.min(32, height * 0.42)}>{metadata.cut}</text>
      <text className="piece-dimensions" x={Math.min(12, width * 0.08)} y={height - 8}>{formatUnit(piece.originalWidth ?? width, settings.unit)} x {formatUnit(piece.originalHeight ?? height, settings.unit)}</text>
    </g>
  );
}

function AlignmentMarks({ piece }) {
  const scale = piece.scale ?? 1;
  const size = 5 * scale;

  if (piece.type === 'gusset') {
    const frontFold = piece.metadata.frontFold * scale;
    const bottomFold = piece.metadata.bottomFold * scale;
    return (
      <g className="alignment-marks">
        <Notch x={frontFold} y={0} size={size} direction="down" />
        <Notch x={frontFold} y={piece.height} size={size} direction="up" />
        <Notch x={bottomFold} y={0} size={size} direction="down" />
        <Notch x={bottomFold} y={piece.height} size={size} direction="up" />
      </g>
    );
  }

  if (piece.type === 'front') {
    return (
      <g className="alignment-marks">
        <Notch x={piece.width / 2} y={0} size={size} direction="down" />
        <Notch x={piece.width / 2} y={piece.height} size={size} direction="up" />
        <Notch x={0} y={piece.height / 2} size={size} direction="right" />
        <Notch x={piece.width} y={piece.height / 2} size={size} direction="left" />
      </g>
    );
  }

  if (piece.type === 'backFlap') {
    const foldY = (piece.metadata.flapHeight + piece.metadata.zipperAllowance) * scale;
    return (
      <g className="alignment-marks">
        <Notch x={piece.width / 2} y={foldY} size={size} direction="down" />
        <Notch x={piece.width / 2} y={piece.height} size={size} direction="up" />
        <Notch x={0} y={foldY + (piece.height - foldY) / 2} size={size} direction="right" />
        <Notch x={piece.width} y={foldY + (piece.height - foldY) / 2} size={size} direction="left" />
      </g>
    );
  }

  return null;
}

function Notch({ x, y, size, direction }) {
  const paths = {
    down: `M ${x - size} ${y} L ${x} ${y + size} L ${x + size} ${y}`,
    up: `M ${x - size} ${y} L ${x} ${y - size} L ${x + size} ${y}`,
    right: `M ${x} ${y - size} L ${x + size} ${y} L ${x} ${y + size}`,
    left: `M ${x} ${y - size} L ${x - size} ${y} L ${x} ${y + size}`,
  };

  return <path className="notch-mark" d={paths[direction]} />;
}

function ClosureMarks({ piece, settings }) {
  const scale = piece.scale ?? 1;
  const x = piece.width / 2;
  const y = getClosureY(piece, scale);

  if (y === null) {
    return null;
  }

  return (
    <g className="closure-marks">
      <ClosureSymbol x={x} y={y} scale={scale} type={settings.closureType} />
      <text className="line-label" x={x + 6 * scale} y={y - 5 * scale}>{piece.type === 'front' ? 'closure receiver' : 'closure mark'}</text>
    </g>
  );
}

function getClosureY(piece, scale) {
  if (piece.type === 'front') {
    return piece.metadata.closureReceiverY * scale;
  }

  if (piece.type === 'backFlap') {
    return piece.metadata.closureFlapY * scale;
  }

  return null;
}

function ClosureSymbol({ x, y, scale, type }) {
  const size = 6 * scale;

  if (type === 'velcro') {
    return <rect className="closure-mark" x={x - size * 1.5} y={y - size} width={size * 3} height={size * 2} />;
  }

  return (
    <g className="closure-mark">
      <circle cx={x} cy={y} r={type === 'button' ? size * 0.75 : size * 0.55} />
      <line x1={x - size} x2={x + size} y1={y} y2={y} />
      <line x1={x} x2={x} y1={y - size} y2={y + size} />
    </g>
  );
}

function renderPieceDetails(piece, settings) {
  const scale = piece.scale ?? 1;

  if (piece.type === 'backFlap') {
    const bodyHeight = piece.metadata.bodyHeight * scale;
    const flapHeight = piece.metadata.flapHeight * scale;
    const zipperAllowance = piece.metadata.zipperAllowance * scale;
    const foldY = flapHeight + zipperAllowance;

    return (
      <>
        <line className="fold-line" x1="0" x2={piece.width} y1={foldY} y2={foldY} />
        <text className="line-label" x="8" y={foldY - 4}>fold line</text>
        {settings.zipperEnabled && (
          <>
            <line className="zipper-line" x1="0" x2={piece.width} y1={flapHeight} y2={flapHeight} />
            <text className="line-label" x="8" y={flapHeight - 4}>zipper seam under flap</text>
          </>
        )}
        <line className="grain-line" x1={piece.width / 2} x2={piece.width / 2} y1={foldY + 16 * scale} y2={foldY + bodyHeight - 16 * scale} />
      </>
    );
  }

  if (piece.type === 'gusset') {
    const frontFold = piece.metadata.frontFold * scale;
    const bottomFold = piece.metadata.bottomFold * scale;
    return (
      <>
        <line className="fold-line" x1={frontFold} x2={frontFold} y1="0" y2={piece.height} />
        <line className="fold-line" x1={bottomFold} x2={bottomFold} y1="0" y2={piece.height} />
        <text className="line-label" x={frontFold + 4} y="14">side fold</text>
        <text className="line-label" x={bottomFold + 4} y="14">bottom fold</text>
        <line className="grain-line" x1="18" x2={piece.width - 18} y1={piece.height / 2} y2={piece.height / 2} />
      </>
    );
  }

  if (piece.type === 'strap') {
    return <line className="grain-line" x1="18" x2={piece.width - 18} y1={piece.height / 2} y2={piece.height / 2} />;
  }

  return <line className="grain-line" x1={piece.width / 2} x2={piece.width / 2} y1="16" y2={piece.height - 16} />;
}

function ScaleCheck({ piece, settings }) {
  return (
    <g className="pattern-piece scale-check" transform={`translate(${piece.x} ${piece.y})`}>
      <rect className="cut-line" x="0" y="0" width={piece.width} height={piece.height} />
      <line className="fold-line" x1="0" x2={piece.width} y1={piece.height / 2} y2={piece.height / 2} />
      <line className="fold-line" x1={piece.width / 2} x2={piece.width / 2} y1="0" y2={piece.height} />
      <text className="piece-title" x="5" y="18">{formatUnit(50, settings.unit)}</text>
      <text className="piece-subtitle" x="5" y="34">scale check</text>
    </g>
  );
}