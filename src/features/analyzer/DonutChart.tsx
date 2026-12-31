import { useMemo } from "react";
import { ArrowUp, Folder } from "lucide-react";
import { formatBytes, formatNumber } from "../../lib/format";
import type { ScanNode } from "../../types/kanso";

interface DonutChartProps {
  currentNode: ScanNode;
  hoveredNode: ScanNode | null;
  canGoUp: boolean;
  onHover: (node: ScanNode | null) => void;
  onSelect: (node: ScanNode) => void;
  onGoUp: () => void;
}

const SLICE_COLORS: Record<string, string> = {
  folder: "#2a9261",
  video: "#f7bf31",
  image: "#2dd4bf",
  audio: "#fbbf24",
  archive: "#fb923c",
  code: "#6ee7b7",
  document: "#94a69b",
  executable: "#fb7185",
  grouped: "#33473c",
  other: "#4b6356",
};

function sliceColor(category: string, index: number): string {
  if (category === "folder") {
    const folderShades = ["#2a9261", "#36b377", "#1f744c", "#47c488", "#236b49"];
    return folderShades[index % folderShades.length] ?? "#2a9261";
  }
  return SLICE_COLORS[category] ?? "#4b6356";
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function annularSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.5) {
    // Full ring rendered as two 180-deg arcs
    const p1 = polarToCartesian(cx, cy, outerR, 0);
    const p2 = polarToCartesian(cx, cy, outerR, 180);
    const i1 = polarToCartesian(cx, cy, innerR, 0);
    const i2 = polarToCartesian(cx, cy, innerR, 180);
    return [
      `M ${p1.x} ${p1.y}`,
      `A ${outerR} ${outerR} 0 1 1 ${p2.x} ${p2.y}`,
      `A ${outerR} ${outerR} 0 1 1 ${p1.x} ${p1.y}`,
      `M ${i1.x} ${i1.y}`,
      `A ${innerR} ${innerR} 0 1 0 ${i2.x} ${i2.y}`,
      `A ${innerR} ${innerR} 0 1 0 ${i1.x} ${i1.y}`,
      "Z",
    ].join(" ");
  }

  const startOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const endOuter = polarToCartesian(cx, cy, outerR, endAngle);
  const startInner = polarToCartesian(cx, cy, innerR, endAngle);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${endInner.x} ${endInner.y}`,
    "Z",
  ].join(" ");
}

interface SliceItem {
  node: ScanNode;
  startAngle: number;
  endAngle: number;
  share: number;
  color: string;
}

export function DonutChart({
  currentNode,
  hoveredNode,
  canGoUp,
  onHover,
  onSelect,
  onGoUp,
}: DonutChartProps) {
  const slices = useMemo<SliceItem[]>(() => {
    const positive = currentNode.children.filter((c) => c.size > 0);
    if (positive.length === 0) return [];

    const MAX_SLICES = 10;
    let display = positive;
    if (positive.length > MAX_SLICES) {
      const head = positive.slice(0, MAX_SLICES - 1);
      const tail = positive.slice(MAX_SLICES - 1);
      display = [
        ...head,
        {
          name: `Otros (${tail.length} elementos)`,
          path: currentNode.path,
          size: tail.reduce((acc, n) => acc + n.size, 0),
          isDir: false,
          fileCount: tail.reduce((acc, n) => acc + n.fileCount, 0),
          category: "grouped",
          children: [],
        },
      ];
    }

    const total = display.reduce((acc, n) => acc + n.size, 0);
    if (total <= 0) return [];

    const gap = display.length > 1 ? 1.8 : 0;
    let cursor = 0;

    return display.map((node, idx) => {
      const share = node.size / total;
      const rawSweep = share * 360;
      const startAngle = cursor + gap / 2;
      const endAngle = Math.max(startAngle + 0.8, cursor + rawSweep - gap / 2);
      cursor += rawSweep;

      return {
        node,
        startAngle,
        endAngle,
        share,
        color: sliceColor(node.category, idx),
      };
    });
  }, [currentNode]);

  const activeInfo = hoveredNode ?? currentNode;
  const activePercent =
    currentNode.size > 0
      ? ((activeInfo.size / currentNode.size) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-kanso-border bg-kanso-surface p-6">
      <div
        className="relative flex h-64 w-64 items-center justify-center"
        onMouseLeave={() => onHover(null)}
      >
        <svg viewBox="0 0 260 260" className="h-full w-full overflow-visible">
          {/* Subtle base track */}
          <circle
            cx="130"
            cy="130"
            r="96"
            fill="none"
            stroke="rgba(255,255,255,0.04)"
            strokeWidth="36"
          />

          {slices.map((slice, idx) => {
            const isHovered =
              hoveredNode?.path === slice.node.path &&
              hoveredNode?.name === slice.node.name;
            const isDimmed = hoveredNode !== null && !isHovered;
            const outerR = isHovered ? 118 : 114;
            const innerR = 76;

            return (
              <path
                key={`${slice.node.path}-${slice.node.name}-${idx}`}
                d={annularSectorPath(
                  130,
                  130,
                  innerR,
                  outerR,
                  slice.startAngle,
                  slice.endAngle,
                )}
                fill={slice.color}
                opacity={isDimmed ? 0.35 : 0.92}
                onMouseEnter={() => onHover(slice.node)}
                onClick={() => slice.node.isDir && onSelect(slice.node)}
                className={`transition-all duration-150 ${
                  slice.node.isDir ? "cursor-pointer" : "cursor-default"
                }`}
              />
            );
          })}
        </svg>

        {/* Center hub */}
        <button
          type="button"
          disabled={!canGoUp}
          onClick={onGoUp}
          title={canGoUp ? "Subir un nivel" : undefined}
          className={`absolute flex h-34 w-34 flex-col items-center justify-center rounded-full bg-kanso-base/95 px-3 text-center ring-1 ring-white/[0.06] transition-colors ${
            canGoUp ? "hover:ring-kanso-gold/40" : "cursor-default"
          }`}
        >
          <p className="font-mono text-lg font-semibold tabular-nums text-kanso-gold">
            {formatBytes(activeInfo.size)}
          </p>
          <p className="mt-0.5 max-w-full truncate text-[11px] font-medium text-kanso-ink">
            {activeInfo.name}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-kanso-subtle">
            {hoveredNode
              ? `${activePercent}%`
              : `${formatNumber(currentNode.fileCount)} arch.`}
          </p>
          {canGoUp && !hoveredNode && (
            <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-kanso-forest-soft">
              <ArrowUp className="h-2.5 w-2.5" />
              Subir
            </span>
          )}
        </button>
      </div>

      {/* Compact legend for top slices */}
      {slices.length > 0 && (
        <div className="mt-5 w-full space-y-1.5 border-t border-kanso-border pt-4">
          {slices.slice(0, 6).map((slice, idx) => {
            const isHovered =
              hoveredNode?.path === slice.node.path &&
              hoveredNode?.name === slice.node.name;

            return (
              <button
                key={`legend-${slice.node.path}-${idx}`}
                type="button"
                onMouseEnter={() => onHover(slice.node)}
                onMouseLeave={() => onHover(null)}
                onClick={() => slice.node.isDir && onSelect(slice.node)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors ${
                  isHovered ? "bg-kanso-elevated" : "hover:bg-kanso-elevated/60"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  {slice.node.isDir && (
                    <Folder className="h-3 w-3 shrink-0 text-kanso-subtle" />
                  )}
                  <span className="truncate text-kanso-ink">
                    {slice.node.name}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-kanso-muted">
                  {(slice.share * 100).toFixed(0)}%
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
