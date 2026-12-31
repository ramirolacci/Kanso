import { useMemo } from "react";
import { File, Folder } from "lucide-react";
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
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-xs font-medium text-kanso-muted">
          Esta carpeta no contiene elementos con tamaño mayor a 0 B.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-kanso-border bg-kanso-surface">
      {/* Integrated header strip matching Cleaner & Duplicates */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kanso-border bg-kanso-elevated/80 px-4 py-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${activeStyle.dot}`} />
          {activeInfo.isDir ? (
            <Folder className="h-3.5 w-3.5 shrink-0 text-kanso-forest-soft" />
          ) : (
            <File className="h-3.5 w-3.5 shrink-0 text-kanso-muted" />
          )}
          <span className="truncate font-medium text-kanso-ink">
            {activeInfo.name}
          </span>
          <span className="hidden font-mono text-[10px] text-kanso-subtle sm:inline">
            · {activeStyle.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 font-mono text-[11px] tabular-nums text-kanso-subtle">
          <span className="font-semibold text-kanso-gold">
            {formatBytes(activeInfo.size)}
          </span>
          <span>·</span>
          <span>{activeShare}%</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            {formatNumber(activeInfo.fileCount)}{" "}
            {activeInfo.fileCount === 1 ? "archivo" : "archivos"}
          </span>
        </div>
      </div>

      <div
        className="relative h-80 w-full bg-kanso-base p-1.5"
        onMouseLeave={() => onHover(null)}
      >
        <div className="relative h-full w-full">
          {rects.map((rect, idx) => {
            const style = getCategoryStyle(rect.node.category);
            const isHovered =
              hoveredNode?.path === rect.node.path &&
              hoveredNode?.name === rect.node.name;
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
                  className={`flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border p-2.5 transition-all duration-150 ${style.tileBg} ${style.tileBorder} ${
                    isHovered ? "ring-1 ring-kanso-gold/60 brightness-115" : ""
                  }`}
                >
                  {showLabel && (
                    <span className="truncate text-[11px] font-medium leading-tight text-kanso-ink">
                      {rect.node.name}
                    </span>
                  )}
                  {showSize && (
                    <span className="truncate font-mono text-[10px] tabular-nums text-kanso-muted">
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
