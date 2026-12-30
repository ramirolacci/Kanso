import type { ScanNode } from "../types/kanso";

export interface TreemapRect {
  node: ScanNode;
  x: number;
  y: number;
  w: number;
  h: number;
  share: number;
}

interface LayoutItem {
  node: ScanNode;
  area: number;
  share: number;
}

function worstAspectRatio(row: LayoutItem[], shortSide: number): number {
  if (row.length === 0 || shortSide <= 0) return Infinity;
  let sum = 0;
  let minArea = Infinity;
  let maxArea = 0;

  for (const item of row) {
    sum += item.area;
    if (item.area < minArea) minArea = item.area;
    if (item.area > maxArea) maxArea = item.area;
  }

  if (minArea <= 0 || sum <= 0) return Infinity;
  const s2 = shortSide * shortSide;
  const sum2 = sum * sum;
  return Math.max((s2 * maxArea) / sum2, sum2 / (s2 * minArea));
}

/**
 * Computes a Squarified Treemap layout in normalized percentage coordinates (0..100).
 */
export function computeTreemap(
  nodes: ScanNode[],
  maxTiles = 36,
): TreemapRect[] {
  const positive = nodes
    .filter((n) => n.size > 0)
    .sort((a, b) => b.size - a.size);

  if (positive.length === 0) return [];

  let displayNodes = positive;
  if (positive.length > maxTiles) {
    const head = positive.slice(0, maxTiles - 1);
    const tail = positive.slice(maxTiles - 1);
    const tailSize = tail.reduce((acc, n) => acc + n.size, 0);
    const tailFiles = tail.reduce((acc, n) => acc + n.fileCount, 0);
    displayNodes = [
      ...head,
      {
        name: `Otros (${tail.length} elementos)`,
        path: head[0]?.path ?? "",
        size: tailSize,
        isDir: false,
        fileCount: tailFiles,
        category: "grouped",
        children: [],
      },
    ];
  }

  const totalSize = displayNodes.reduce((acc, n) => acc + n.size, 0);
  if (totalSize <= 0) return [];

  const totalArea = 100 * 100;
  const items: LayoutItem[] = displayNodes.map((node) => ({
    node,
    share: node.size / totalSize,
    area: (node.size / totalSize) * totalArea,
  }));

  const rects: TreemapRect[] = [];
  let x = 0;
  let y = 0;
  let w = 100;
  let h = 100;

  let remaining = [...items];
  while (remaining.length > 0) {
    const shortSide = Math.min(w, h);
    const row: LayoutItem[] = [];

    while (remaining.length > 0) {
      const next = remaining[0]!;
      const candidate = [...row, next];

      if (
        row.length === 0 ||
        worstAspectRatio(candidate, shortSide) <=
          worstAspectRatio(row, shortSide)
      ) {
        row.push(next);
        remaining.shift();
      } else {
        break;
      }
    }

    const rowArea = row.reduce((acc, item) => acc + item.area, 0);
    const horizontal = w >= h;

    if (horizontal) {
      const rowWidth = h > 0 ? rowArea / h : 0;
      let cursorY = y;
      for (const item of row) {
        const itemH = rowWidth > 0 ? item.area / rowWidth : 0;
        rects.push({
          node: item.node,
          x,
          y: cursorY,
          w: rowWidth,
          h: itemH,
          share: item.share,
        });
        cursorY += itemH;
      }
      x += rowWidth;
      w = Math.max(0, w - rowWidth);
    } else {
      const rowHeight = w > 0 ? rowArea / w : 0;
      let cursorX = x;
      for (const item of row) {
        const itemW = rowHeight > 0 ? item.area / rowHeight : 0;
        rects.push({
          node: item.node,
          x: cursorX,
          y,
          w: itemW,
          h: rowHeight,
          share: item.share,
        });
        cursorX += itemW;
      }
      y += rowHeight;
      h = Math.max(0, h - rowHeight);
    }
  }

  return rects;
}
