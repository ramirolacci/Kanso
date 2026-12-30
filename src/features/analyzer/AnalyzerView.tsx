import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  HardDrive,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Square,
  Usb,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  formatNumber,
  getUsageAccent,
} from "../../lib/format";
import { useAppStore } from "../../stores/useAppStore";
import { resolveCurrentNode, useScanStore } from "../../stores/useScanStore";
import { InspectorTable } from "./InspectorTable";
import { TreemapChart } from "./TreemapChart";

export function AnalyzerView() {
  const drives = useAppStore((s) => s.drives);
  const selectedDriveMount = useAppStore((s) => s.selectedDrive);
  const setSelectedDrive = useAppStore((s) => s.setSelectedDrive);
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

  const totalSystemBytes = drives.reduce((acc, d) => acc + d.totalBytes, 0);
  const totalUsedBytes = drives.reduce((acc, d) => acc + d.usedBytes, 0);
  const totalFreeBytes = drives.reduce((acc, d) => acc + d.availableBytes, 0);

  const handleTrashed = (path: string) => {
    removeNodeByPath(path);
    void refreshDrives();
  };

  if (isLoadingDrives && drives.length === 0) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
        <div className="grid grid-cols-3 gap-4">
          <div className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/40" />
          <div className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/40" />
          <div className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/40" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-kanso-forest-soft">
            Analizador de Almacenamiento
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-kanso-ink">
            {currentNode
              ? `Mapa visual — ${result?.root.name}`
              : "Panorama de tus unidades"}
          </h1>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-kanso-muted">
          <span>Total: {formatBytes(totalSystemBytes)}</span>
          <span className="text-kanso-border">|</span>
          <span>Usado: {formatBytes(totalUsedBytes)}</span>
          <span className="text-kanso-border">|</span>
          <span className="text-kanso-gold">
            Libre: {formatBytes(totalFreeBytes)}
          </span>
        </div>
      </div>

      {scanError && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      {isScanning && progress && (
        <section className="rounded-2xl border border-zinc-700/80 bg-zinc-900/70 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-100" />
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Escaneando en paralelo{" "}
                  <span className="font-mono text-zinc-300">
                    {scanningTarget}
                  </span>
                </p>
                <p className="mt-0.5 max-w-xl truncate font-mono text-[11px] text-zinc-500">
                  {progress.currentPath}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void cancelScan()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-rose-500/50 hover:text-rose-300"
            >
              <Square className="h-3 w-3 fill-current" />
              Cancelar
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
              <p className="text-[11px] text-zinc-500">Archivos</p>
              <p className="mt-1 font-mono text-base font-medium tabular-nums text-zinc-100">
                {formatNumber(progress.scannedFiles)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
              <p className="text-[11px] text-zinc-500">Carpetas</p>
              <p className="mt-1 font-mono text-base font-medium tabular-nums text-zinc-100">
                {formatNumber(progress.scannedDirs)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
              <p className="text-[11px] text-zinc-500">Tamaño indexado</p>
              <p className="mt-1 font-mono text-base font-medium tabular-nums text-zinc-100">
                {formatBytes(progress.totalBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
              <p className="text-[11px] text-zinc-500">Tiempo</p>
              <p className="mt-1 font-mono text-base font-medium tabular-nums text-zinc-100">
                {formatDuration(progress.elapsedMs)}
              </p>
            </div>
          </div>
        </section>
      )}

      {!isScanning && currentNode && result && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 px-4 py-3">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={pathStack.length > 1 ? goUp : clearResult}
                className="mr-1 inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1 text-zinc-300 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {pathStack.length > 1 ? "Subir" : "Unidades"}
              </button>

              {pathStack.map((segment, index) => {
                const isLast = index === pathStack.length - 1;
                const label =
                  index === 0
                    ? segment
                    : (segment.split(/[\\/]/).filter(Boolean).pop() ?? segment);

                return (
                  <div key={segment} className="flex items-center gap-1">
                    {index > 0 && (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
                    )}
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => jumpToIndex(index)}
                      className={`rounded-md px-1.5 py-0.5 font-mono transition-colors ${
                        isLast
                          ? "bg-zinc-800 text-zinc-100"
                          : "text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100"
                      }`}
                    >
                      {label}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[11px] tabular-nums text-zinc-500 xl:inline">
                {formatDuration(result.durationMs)} ·{" "}
                {formatNumber(result.totalFiles)} archivos
                {result.skippedEntries > 0
                  ? ` · ${formatNumber(result.skippedEntries)} omitidas`
                  : ""}
              </span>
              <button
                type="button"
                onClick={() => void startScan(currentNode.path)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Re-escanear
              </button>
            </div>
          </div>

          <TreemapChart
            currentNode={currentNode}
            hoveredNode={hoveredNode}
            onHover={setHoveredNode}
            onSelect={zoomInto}
          />

          <InspectorTable
            currentNode={currentNode}
            onZoomInto={zoomInto}
            onTrashed={handleTrashed}
          />
        </section>
      )}

      {!isScanning && !currentNode && selectedDrive && (
        <>
          <section className="rounded-2xl border border-kanso-border bg-kanso-surface p-6 shadow-lg shadow-black/20">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-kanso-forest/40 bg-kanso-base">
                  {selectedDrive.isRemovable ? (
                    <Usb className="h-5 w-5 text-kanso-forest-soft" />
                  ) : (
                    <HardDrive className="h-5 w-5 text-kanso-forest-soft" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-semibold tracking-tight text-kanso-ink">
                      {selectedDrive.name}
                    </h2>
                    <span className="rounded-md border border-kanso-border bg-kanso-base px-2 py-0.5 font-mono text-xs text-kanso-muted">
                      {selectedDrive.mountPoint}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getUsageAccent(selectedDrive.usagePercent).badge}`}
                    >
                      {getUsageAccent(selectedDrive.usagePercent).label}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-kanso-subtle">
                    {selectedDrive.kind} · {selectedDrive.fileSystem} ·{" "}
                    {selectedDrive.isRemovable ? "Extraíble" : "Unidad fija"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void startScan(selectedDrive.mountPoint)}
                className="inline-flex items-center gap-2 rounded-xl bg-kanso-gold px-4 py-2.5 text-sm font-semibold text-kanso-base shadow-sm transition-colors hover:bg-kanso-gold-hover active:scale-[0.99]"
              >
                <ScanSearch className="h-4 w-4" />
                Escanear {selectedDrive.mountPoint.replace(/\\$/, "")}
              </button>
            </div>

            <div className="mt-6">
              <div className="flex items-baseline justify-between font-mono text-xs tabular-nums">
                <span className="text-kanso-muted">
                  {formatBytes(selectedDrive.usedBytes)} usados de{" "}
                  {formatBytes(selectedDrive.totalBytes)}
                </span>
                <span
                  className={`text-sm font-semibold ${getUsageAccent(selectedDrive.usagePercent).text}`}
                >
                  {selectedDrive.usagePercent.toFixed(1)}%
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-kanso-base ring-1 ring-inset ring-kanso-border">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getUsageAccent(selectedDrive.usagePercent).bar}`}
                  style={{
                    width: `${Math.min(100, selectedDrive.usagePercent)}%`,
                  }}
                />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-kanso-border/80 bg-kanso-base/75 p-3.5">
                  <p className="text-[11px] text-kanso-subtle">Espacio ocupado</p>
                  <p className="mt-1 font-mono text-base font-medium tabular-nums text-kanso-ink">
                    {formatBytes(selectedDrive.usedBytes)}
                  </p>
                </div>
                <div className="rounded-xl border border-kanso-border/80 bg-kanso-base/75 p-3.5">
                  <p className="text-[11px] text-kanso-subtle">
                    Espacio disponible
                  </p>
                  <p className="mt-1 font-mono text-base font-medium tabular-nums text-kanso-forest-soft">
                    {formatBytes(selectedDrive.availableBytes)}
                  </p>
                </div>
                <div className="rounded-xl border border-kanso-border/80 bg-kanso-base/75 p-3.5">
                  <p className="text-[11px] text-kanso-subtle">Capacidad total</p>
                  <p className="mt-1 font-mono text-base font-medium tabular-nums text-kanso-ink">
                    {formatBytes(selectedDrive.totalBytes)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-widest text-kanso-subtle">
                Todas las unidades detectadas
              </h3>
              <span className="flex items-center gap-1.5 text-[11px] text-kanso-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-kanso-forest-soft" />
                Escáner paralelo listo (`jwalk` + `rayon`)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {drives.map((drive) => {
                const isSelected =
                  drive.mountPoint === selectedDrive.mountPoint;
                const accent = getUsageAccent(drive.usagePercent);

                return (
                  <button
                    key={drive.mountPoint}
                    type="button"
                    onClick={() => setSelectedDrive(drive.mountPoint)}
                    className={`group rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-kanso-forest/60 bg-kanso-elevated"
                        : "border-kanso-border bg-kanso-surface/70 hover:border-kanso-forest/40 hover:bg-kanso-elevated/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-kanso-ink">
                          {drive.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-kanso-subtle">
                          {drive.mountPoint} · {drive.kind} · {drive.fileSystem}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-kanso-subtle transition-colors group-hover:text-kanso-gold" />
                    </div>

                    <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-kanso-base">
                      <div
                        className={`h-full rounded-full ${accent.bar}`}
                        style={{
                          width: `${Math.min(100, drive.usagePercent)}%`,
                        }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-kanso-muted">
                      <span>{formatBytes(drive.usedBytes)}</span>
                      <span className="text-kanso-subtle">
                        {formatBytes(drive.availableBytes)} libres
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
