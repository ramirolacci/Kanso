import { useMemo } from "react";
import { Folder, File } from "lucide-react";
import { formatBytes, formatNumber, getCategoryStyle } from "../../lib/format";
import { computeTreemap } from "../../lib/treemap";
import type { ScanNode } from "../../types/kanso";

interface TreemapChartProps {
  currentNode: ScanNode;
  hoveredNode: ScanNode | null;
  onHover: (node: ScanNode | null) => void;
  onSelect: (node: ScanNode) => void;
}

export function TreemapChart({
  currentNode,
  hoveredNode,
  onHover,
  onSelect,
}: TreemapChartProps) {
  const rects = useMemo(
    () => computeTreemap(currentNode.children, 36),
    [currentNode.children],
  );

  const activeInfo = hoveredNode ?? currentNode;
  const activeStyle = getCategoryStyle(activeInfo.category);
  const activeShare =
    currentNode.size > 0
      ? ((activeInfo.size / currentNode.size) * 100).toFixed(1)
      : "0.0";

  if (rects.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/30 text-sm text-zinc-500">
        Esta carpeta no contiene elementos con tamaño mayor a 0 B.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-kanso-border bg-kanso-surface px-4 py-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`h-2 w-2 shrink-0 rounded-full ${activeStyle.dot}`} />
          {activeInfo.isDir ? (
            <Folder className="h-3.5 w-3.5 shrink-0 text-kanso-forest-soft" />
          ) : (
            <File className="h-3.5 w-3.5 shrink-0 text-kanso-muted" />
          )}
          <span className="truncate font-medium text-kanso-ink">
            {activeInfo.name}
          </span>
          <span className="hidden rounded border border-kanso-border bg-kanso-base px-1.5 py-0.5 text-[10px] text-kanso-muted sm:inline">
            {activeStyle.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums text-kanso-muted">
          <span className="font-semibold text-kanso-gold">
            {formatBytes(activeInfo.size)}
          </span>
          <span>{activeShare}%</span>
          <span className="hidden text-kanso-border sm:inline">·</span>
          <span className="hidden sm:inline">
            {formatNumber(activeInfo.fileCount)}{" "}
            {activeInfo.fileCount === 1 ? "archivo" : "archivos"}
          </span>
        </div>
      </div>

      <div
        className="relative h-80 w-full overflow-hidden rounded-xl border border-kanso-border bg-kanso-base p-1"
        onMouseLeave={() => onHover(null)}
      >
        <div className="relative h-full w-full">
          {rects.map((rect, idx) => {
            const style = getCategoryStyle(rect.node.category);
            const isHovered = hoveredNode?.path === rect.node.path && hoveredNode?.name === rect.node.name;
            const showLabel = rect.w >= 9 && rect.h >= 12;
            const showSize = rect.w >= 11 && rect.h >= 20;
            const clickable = rect.node.isDir;

            return (
              <button
                key={`${rect.node.path}-${rect.node.name}-${idx}`}
                type="button"
                onMouseEnter={() => onHover(rect.node)}
                onClick={() => clickable && onSelect(rect.node)}
                style={{
                  left: `${rect.x}%`,
                  top: `${rect.y}%`,
                  width: `${rect.w}%`,
                  height: `${rect.h}%`,
                }}
                className={`group absolute p-[2px] text-left focus:outline-none ${
                  clickable ? "cursor-pointer" : "cursor-default"
                }`}
              >
                <div
                  className={`flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border p-2 transition-all duration-150 ${style.tileBg} ${style.tileBorder} ${
                    isHovered ? "ring-1 ring-zinc-200/70 brightness-125" : ""
                  }`}
                >
                  {showLabel && (
                    <span className="truncate text-[11px] font-medium leading-tight text-zinc-100">
                      {rect.node.name}
                    </span>
                  )}
                  {showSize && (
                    <span className="truncate font-mono text-[10px] tabular-nums text-zinc-300/80">
                      {formatBytes(rect.node.size)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
