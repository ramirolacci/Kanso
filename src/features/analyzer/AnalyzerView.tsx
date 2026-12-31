import { useEffect } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Download,
  FileText,
  Film,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Monitor,
  PieChart,
  RotateCcw,
  ScanSearch,
  Square,
  Usb,
} from "lucide-react";
import { LoadingStage } from "../../components/LoadingStage";
import {
  formatBytes,
  formatDuration,
  formatNumber,
  getUsageAccent,
} from "../../lib/format";
import { useAppStore } from "../../stores/useAppStore";
import { resolveCurrentNode, useScanStore } from "../../stores/useScanStore";
import { DonutChart } from "./DonutChart";
import { InspectorTable } from "./InspectorTable";

const FOLDER_ICONS: Record<string, typeof Folder> = {
  downloads: Download,
  desktop: Monitor,
  documents: FileText,
  pictures: ImageIcon,
  videos: Film,
};

export function AnalyzerView() {
  const drives = useAppStore((s) => s.drives);
  const quickFolders = useAppStore((s) => s.quickFolders);
  const selectedDriveMount = useAppStore((s) => s.selectedDrive);
  const refreshDrives = useAppStore((s) => s.refreshDrives);
  const isLoadingDrives = useAppStore((s) => s.isLoadingDrives);

  const isScanning = useScanStore((s) => s.isScanning);
  const scanningTarget = useScanStore((s) => s.scanningTarget);
  const progress = useScanStore((s) => s.progress);
  const result = useScanStore((s) => s.result);
  const scanError = useScanStore((s) => s.error);
  const pathStack = useScanStore((s) => s.pathStack);
  const hoveredNode = useScanStore((s) => s.hoveredNode);
  const startScan = useScanStore((s) => s.startScan);
  const cancelScan = useScanStore((s) => s.cancelScan);
  const zoomInto = useScanStore((s) => s.zoomInto);
  const jumpToIndex = useScanStore((s) => s.jumpToIndex);
  const goUp = useScanStore((s) => s.goUp);
  const setHoveredNode = useScanStore((s) => s.setHoveredNode);
  const removeNodeByPath = useScanStore((s) => s.removeNodeByPath);
  const clearResult = useScanStore((s) => s.clearResult);

  const selectedDrive =
    drives.find((d) => d.mountPoint === selectedDriveMount) ?? drives[0];
  const currentNode = resolveCurrentNode(result?.root ?? null, pathStack);

  useEffect(() => {
    if (!selectedDriveMount || !result) return;
    const drivePrefix = selectedDriveMount.trim().toUpperCase();
    const rootPath = result.root.path.trim().toUpperCase();
    if (!rootPath.startsWith(drivePrefix)) {
      clearResult();
    }
  }, [selectedDriveMount, result, clearResult]);

  const handleTrashed = (path: string) => {
    removeNodeByPath(path);
    void refreshDrives();
  };

  if (isLoadingDrives && drives.length === 0) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-xl border border-kanso-border bg-kanso-surface/60" />
        <div className="grid grid-cols-5 gap-3">
          <div className="h-24 animate-pulse rounded-xl border border-kanso-border bg-kanso-surface/40" />
          <div className="h-24 animate-pulse rounded-xl border border-kanso-border bg-kanso-surface/40" />
          <div className="h-24 animate-pulse rounded-xl border border-kanso-border bg-kanso-surface/40" />
          <div className="h-24 animate-pulse rounded-xl border border-kanso-border bg-kanso-surface/40" />
          <div className="h-24 animate-pulse rounded-xl border border-kanso-border bg-kanso-surface/40" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-kanso-border/70 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-kanso-ink">
          Analizador
        </h1>
        <p className="mt-0.5 text-xs text-kanso-muted">
          {currentNode
            ? "Hacé clic en cualquier carpeta del mapa para profundizar · Alt+↑ para subir"
            : "Visualizá qué carpetas y archivos ocupan tu almacenamiento"}
        </p>
      </div>

      {/* Unified drive control bar */}
      {selectedDrive && !currentNode && (
        <section className="rounded-xl border border-kanso-border bg-kanso-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-kanso-base ring-1 ring-white/[0.06]">
                {selectedDrive.isRemovable ? (
                  <Usb className="h-4 w-4 text-kanso-forest-soft" />
                ) : (
                  <HardDrive className="h-4 w-4 text-kanso-forest-soft" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium text-kanso-ink">
                    {selectedDrive.name}
                  </span>
                  <span className="font-mono text-xs text-kanso-subtle">
                    {selectedDrive.mountPoint}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-kanso-base">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getUsageAccent(selectedDrive.usagePercent).bar}`}
                      style={{
                        width: `${Math.min(100, selectedDrive.usagePercent)}%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-kanso-muted">
                    {selectedDrive.usagePercent.toFixed(1)}%
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] tabular-nums text-kanso-subtle">
                  <span>{formatBytes(selectedDrive.usedBytes)} usados</span>
                  <span>·</span>
                  <span className="text-kanso-forest-soft">
                    {formatBytes(selectedDrive.availableBytes)} libres
                  </span>
                  <span>·</span>
                  <span>{formatBytes(selectedDrive.totalBytes)} totales</span>
                </div>
              </div>
            </div>

            {isScanning ? (
              <button
                type="button"
                onClick={() => void cancelScan()}
                className="btn-danger h-9 px-4 text-[13px]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Cancelar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startScan(selectedDrive.mountPoint)}
                className="btn-primary shrink-0"
              >
                <ScanSearch className="h-4 w-4" />
                Escanear
              </button>
            )}
          </div>
        </section>
      )}

      {scanError && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      {/* Unified Kanso loading screen */}
      {isScanning && progress && (
        <LoadingStage
          title={`Escaneando ${scanningTarget ?? selectedDrive?.mountPoint ?? ""}...`}
          subtitle={progress.currentPath}
          meta={`${formatNumber(progress.scannedFiles)} archivos · ${formatBytes(progress.totalBytes)} · ${formatDuration(progress.elapsedMs)}`}
        />
      )}

      {/* Scan result: single-line breadcrumb + side-by-side Donut & Inspector */}
      {!isScanning && currentNode && result && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-kanso-border bg-kanso-surface px-4 py-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-xs">
              <button
                type="button"
                onClick={pathStack.length > 1 ? goUp : clearResult}
                className="btn-secondary mr-1.5 h-7 shrink-0 px-2.5 text-[11px]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {pathStack.length > 1 ? "Subir" : "Volver"}
              </button>

              {(() => {
                const labelOf = (seg: string, index: number) =>
                  index === 0 && /^[a-zA-Z]:\\?$/.test(seg)
                    ? seg
                    : (seg.split(/[\\/]/).filter(Boolean).pop() ?? seg);

                const MAX_CHARS = 78;
                const labels = pathStack.map((seg, i) => labelOf(seg, i));
                const totalChars = labels.reduce(
                  (acc, l) => acc + Math.min(l.length, 28) + 3,
                  0,
                );

                let visible: Array<
                  | { kind: "item"; index: number; segment: string; label: string }
                  | { kind: "ellipsis"; targetIndex: number }
                >;

                if (totalChars <= MAX_CHARS || pathStack.length <= 2) {
                  visible = pathStack.map((segment, index) => ({
                    kind: "item",
                    index,
                    segment,
                    label: labels[index]!,
                  }));
                } else {
                  // Keep root + as many trailing segments as fit in MAX_CHARS
                  const rootCost = Math.min(labels[0]!.length, 28) + 6;
                  let budget = MAX_CHARS - rootCost;
                  const tailIndices: number[] = [];

                  for (let i = pathStack.length - 1; i >= 1; i--) {
                    const cost = Math.min(labels[i]!.length, 28) + 3;
                    if (tailIndices.length === 0 || budget - cost >= 0) {
                      tailIndices.unshift(i);
                      budget -= cost;
                    } else {
                      break;
                    }
                  }

                  const firstTail = tailIndices[0] ?? pathStack.length - 1;
                  visible = [
                    {
                      kind: "item",
                      index: 0,
                      segment: pathStack[0]!,
                      label: labels[0]!,
                    },
                  ];

                  if (firstTail > 1) {
                    visible.push({
                      kind: "ellipsis",
                      targetIndex: firstTail - 1,
                    });
                  }

                  for (const idx of tailIndices) {
                    visible.push({
                      kind: "item",
                      index: idx,
                      segment: pathStack[idx]!,
                      label: labels[idx]!,
                    });
                  }
                }

                return visible.map((entry, idx) => {
                  if (entry.kind === "ellipsis") {
                    return (
                      <div
                        key="ellipsis"
                        className="flex shrink-0 items-center gap-1"
                      >
                        <ChevronRight className="h-3.5 w-3.5 text-kanso-subtle" />
                        <button
                          type="button"
                          onClick={() => jumpToIndex(entry.targetIndex)}
                          title="Volver a carpeta anterior"
                          className="rounded-md px-1.5 py-0.5 font-mono text-kanso-subtle transition-colors hover:bg-kanso-elevated/70 hover:text-kanso-ink"
                        >
                          ···
                        </button>
                      </div>
                    );
                  }

                  const isLast = entry.index === pathStack.length - 1;

                  return (
                    <div
                      key={entry.segment}
                      className="flex min-w-0 shrink items-center gap-1"
                    >
                      {idx > 0 && (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-kanso-subtle" />
                      )}
                      <button
                        type="button"
                        disabled={isLast}
                        title={entry.segment}
                        onClick={() => jumpToIndex(entry.index)}
                        className={`max-w-56 truncate rounded-md px-1.5 py-0.5 font-mono transition-colors ${
                          isLast
                            ? "bg-kanso-elevated text-kanso-gold"
                            : "text-kanso-muted hover:bg-kanso-elevated/70 hover:text-kanso-ink"
                        }`}
                      >
                        {entry.label}
                      </button>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <span className="hidden font-mono text-[11px] tabular-nums text-kanso-subtle lg:inline">
                {formatNumber(result.totalFiles)} archivos ·{" "}
                {formatDuration(result.durationMs)}
              </span>
              <button
                type="button"
                onClick={() => void startScan(currentNode.path)}
                className="btn-secondary h-7 px-2.5 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" />
                Re-escanear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[340px_1fr]">
            <DonutChart
              currentNode={currentNode}
              hoveredNode={hoveredNode}
              canGoUp={pathStack.length > 1}
              onHover={setHoveredNode}
              onSelect={zoomInto}
              onGoUp={goUp}
            />

            <InspectorTable
              currentNode={currentNode}
              hoveredNode={hoveredNode}
              onHover={setHoveredNode}
              onZoomInto={zoomInto}
              onTrashed={handleTrashed}
            />
          </div>
        </section>
      )}

      {/* Idle view: quick folders + quiet borderless empty state */}
      {!isScanning && !currentNode && selectedDrive && (
        <>
          {quickFolders.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium uppercase tracking-wider text-kanso-subtle">
                Escaneo rápido por carpeta
              </h2>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {quickFolders.map((folder) => {
                  const Icon = FOLDER_ICONS[folder.id] ?? Folder;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => void startScan(folder.path)}
                      className="group flex flex-col justify-between rounded-xl border border-kanso-border bg-kanso-surface p-3.5 text-left transition-all hover:border-white/[0.14] hover:bg-kanso-elevated"
                    >
                      <div className="flex items-center justify-between">
                        <Icon className="h-4 w-4 text-kanso-forest-soft" />
                        <ArrowUpRight className="h-3.5 w-3.5 text-kanso-subtle transition-colors group-hover:text-kanso-gold" />
                      </div>
                      <div className="mt-3">
                        <p className="text-xs font-medium text-kanso-ink">
                          {folder.label}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-kanso-subtle">
                          {folder.path}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <PieChart className="h-5 w-5 text-kanso-subtle/60" />
            <p className="mt-3 text-xs font-medium text-kanso-muted">
              Todavía no se escaneó {selectedDrive.mountPoint}
            </p>
            <p className="mt-1 max-w-md text-[11px] text-kanso-subtle">
              Elegí una carpeta rápida arriba o presioná{" "}
              <span className="text-kanso-ink">Escanear</span> para explorar el
              mapa visual de tu almacenamiento.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
