const WORKSPACE_PADDING = 26;
const PIECE_GAP = 22;
export const PAPER_SIZES = {
  a4: { name: 'A4', width: 210, height: 297 },
  a3: { name: 'A3', width: 297, height: 420 },
};

export function createLayout(pattern, settings) {
  return settings.layoutMode === 'a4' ? createPrintLayout(pattern.pieces, settings) : createWorkspaceLayout(pattern.pieces);
}

function createWorkspaceLayout(pieces) {
  let cursorX = WORKSPACE_PADDING;
  let cursorY = WORKSPACE_PADDING;
  let rowHeight = 0;
  const maxRowWidth = Math.max(620, Math.min(940, getTotalAreaWidth(pieces)));

  const placedPieces = pieces.map((piece) => {
    if (cursorX + piece.width > maxRowWidth && cursorX > WORKSPACE_PADDING) {
      cursorX = WORKSPACE_PADDING;
      cursorY += rowHeight + PIECE_GAP;
      rowHeight = 0;
    }

    const placedPiece = { ...piece, x: cursorX, y: cursorY, page: 1, scale: 1 };
    cursorX += piece.width + PIECE_GAP;
    rowHeight = Math.max(rowHeight, piece.height);
    return placedPiece;
  });

  const width = Math.max(maxRowWidth + WORKSPACE_PADDING, ...placedPieces.map((piece) => piece.x + piece.width + WORKSPACE_PADDING));
  const height = Math.max(360, cursorY + rowHeight + WORKSPACE_PADDING);

  return { mode: 'workspace', width, height, viewBox: `0 0 ${width} ${height}`, pages: [], pieces: placedPieces, scale: 1 };
}

function createPrintLayout(pieces, settings) {
  const paper = PAPER_SIZES[settings.paperSize] ?? PAPER_SIZES.a4;
  const margin = 10;
  const gap = 10;
  const usableWidth = paper.width - margin * 2;
  const usableHeight = paper.height - margin * 2;
  const scale = settings.printScale === 'fit' ? getFitScale(pieces, usableWidth, usableHeight) : getExplicitScale(settings);
  const scaledPieces = pieces.map((piece) => ({ ...piece, originalWidth: piece.width, originalHeight: piece.height, width: piece.width * scale, height: piece.height * scale, scale }));

  let page = 1;
  let cursorX = margin;
  let cursorY = margin;
  let rowHeight = 0;

  const placedPieces = scaledPieces.map((piece) => {
    if (piece.width > usableWidth || piece.height > usableHeight) {
      const pageStartY = (page - 1) * paper.height + margin;
      const pageHasContent = cursorX !== margin || cursorY !== pageStartY || rowHeight !== 0;

      if (pageHasContent) {
        page += 1;
        cursorX = margin;
        cursorY = (page - 1) * paper.height + margin;
        rowHeight = 0;
      }

      const oversizedScale = Math.min(usableWidth / piece.width, usableHeight / piece.height);
      const fittedPiece = { ...piece, width: piece.width * oversizedScale, height: piece.height * oversizedScale, scale: piece.scale * oversizedScale };
      const placedOversizedPiece = { ...fittedPiece, x: margin, y: (page - 1) * paper.height + margin, page };
      page += 1;
      cursorX = margin;
      cursorY = (page - 1) * paper.height + margin;
      rowHeight = 0;
      return placedOversizedPiece;
    }

    if (cursorX + piece.width > paper.width - margin && cursorX > margin) {
      cursorX = margin;
      cursorY += rowHeight + gap;
      rowHeight = 0;
    }

    if (cursorY + piece.height > page * paper.height - margin && cursorY > (page - 1) * paper.height + margin) {
      page += 1;
      cursorX = margin;
      cursorY = (page - 1) * paper.height + margin;
      rowHeight = 0;
    }

    const placedPiece = { ...piece, x: cursorX, y: cursorY, page };
    cursorX += piece.width + gap;
    rowHeight = Math.max(rowHeight, piece.height);
    return placedPiece;
  });

  const pageCount = Math.max(1, ...placedPieces.map((piece) => piece.page));
  const pages = Array.from({ length: pageCount }, (_, index) => ({ x: 0, y: index * paper.height, width: paper.width, height: paper.height, number: index + 1 }));

  return { mode: 'a4', paper, width: paper.width, height: paper.height * pageCount, viewBox: `0 0 ${paper.width} ${paper.height * pageCount}`, pages, pieces: placedPieces, scale };
}

function getTotalAreaWidth(pieces) {
  return pieces.reduce((total, piece) => total + piece.width + PIECE_GAP, WORKSPACE_PADDING * 2);
}

function getExplicitScale(settings) {
  return settings.printScale === 'custom' ? Number(settings.customScale) / 100 : 1;
}

function getFitScale(pieces, usableWidth, usableHeight) {
  const largestWidth = Math.max(...pieces.map((piece) => piece.width));
  const largestHeight = Math.max(...pieces.map((piece) => piece.height));
  return Math.min(1, usableWidth / largestWidth, usableHeight / largestHeight);
}