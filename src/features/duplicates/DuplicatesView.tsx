import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Fingerprint,
  FolderOpen,
  Loader2,
  ScanSearch,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatNumber,
} from "../../lib/format";
import { tauriApi } from "../../lib/tauri";
import { useAppStore } from "../../stores/useAppStore";
import { useDedupStore } from "../../stores/useDedupStore";

const SIZE_THRESHOLDS = [
  { label: "100 KB", bytes: 100 * 1024 },
  { label: "1 MB", bytes: 1024 * 1024 },
  { label: "10 MB", bytes: 10 * 1024 * 1024 },
  { label: "50 MB", bytes: 50 * 1024 * 1024 },
] as const;

export function DuplicatesView() {
  const selectedDrive = useAppStore((s) => s.selectedDrive);
  const refreshDrives = useAppStore((s) => s.refreshDrives);

  const minSizeBytes = useDedupStore((s) => s.minSizeBytes);
  const setMinSizeBytes = useDedupStore((s) => s.setMinSizeBytes);
  const isRunning = useDedupStore((s) => s.isRunning);
  const progress = useDedupStore((s) => s.progress);
  const result = useDedupStore((s) => s.result);
  const selectedPaths = useDedupStore((s) => s.selectedPaths);
  const isTrashing = useDedupStore((s) => s.isTrashing);
  const lastBatch = useDedupStore((s) => s.lastBatch);
  const error = useDedupStore((s) => s.error);
  const startDedup = useDedupStore((s) => s.startDedup);
  const cancelDedup = useDedupStore((s) => s.cancelDedup);
  const togglePath = useDedupStore((s) => s.togglePath);
  const selectKeepOldest = useDedupStore((s) => s.selectKeepOldest);
  const selectKeepNewest = useDedupStore((s) => s.selectKeepNewest);
  const clearSelection = useDedupStore((s) => s.clearSelection);
  const trashSelected = useDedupStore((s) => s.trashSelected);

  const [confirmTrash, setConfirmTrash] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedPaths), [selectedPaths]);

  const { selectedBytes, fullySelectedGroups } = useMemo(() => {
    if (!result) return { selectedBytes: 0, fullySelectedGroups: 0 };
    let bytes = 0;
    let fullCount = 0;
    for (const group of result.groups) {
      let inGroup = 0;
      for (const f of group.files) {
        if (selectedSet.has(f.path)) {
          bytes += f.size;
          inGroup++;
        }
      }
      if (inGroup === group.files.length) fullCount++;
    }
    return { selectedBytes: bytes, fullySelectedGroups: fullCount };
  }, [result, selectedSet]);

  const handleConfirmTrash = async () => {
    const batch = await trashSelected();
    setConfirmTrash(false);
    if (batch && batch.trashedPaths.length > 0) {
      void refreshDrives();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-kanso-forest-soft">
            Detector de Duplicados · BLAKE3
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-kanso-ink">
            Eliminá archivos idénticos sin riesgo
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-kanso-forest/35 bg-kanso-forest/15 px-3 py-1.5 text-xs text-kanso-forest-soft">
          <ShieldCheck className="h-3.5 w-3.5" />
          Protección de carpetas de sistema activa
        </span>
      </div>

      {/* Control panel */}
      <section className="rounded-2xl border border-kanso-border bg-kanso-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-[11px] text-kanso-subtle">Unidad objetivo</p>
              <p className="mt-0.5 font-mono text-sm font-medium text-kanso-ink">
                {selectedDrive ?? "Ninguna"}
              </p>
            </div>

            <div className="h-8 w-px bg-kanso-border" />

            <div>
              <p className="text-[11px] text-kanso-subtle">Tamaño mínimo</p>
              <div className="mt-1 flex items-center gap-1">
                {SIZE_THRESHOLDS.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setMinSizeBytes(t.bytes)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-xs transition-colors ${
                      minSizeBytes === t.bytes
                        ? "bg-kanso-forest font-medium text-white"
                        : "border border-kanso-border bg-kanso-base text-kanso-muted hover:text-kanso-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isRunning ? (
            <button
              type="button"
              onClick={() => void cancelDedup()}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-kanso-base px-4 py-2.5 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-950/40"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Cancelar análisis
            </button>
          ) : (
            <button
              type="button"
              disabled={!selectedDrive}
              onClick={() => selectedDrive && void startDedup(selectedDrive)}
              className="inline-flex items-center gap-2 rounded-xl bg-kanso-gold px-4 py-2.5 text-sm font-semibold text-kanso-base transition-colors hover:bg-kanso-gold-hover disabled:opacity-50"
            >
              <ScanSearch className="h-4 w-4" />
              Buscar duplicados en {selectedDrive?.replace(/\\$/, "")}
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {lastBatch && lastBatch.trashedPaths.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-950/25 px-4 py-3 text-sm text-emerald-200">
          <span className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            Se enviaron{" "}
            <strong>{lastBatch.trashedPaths.length} archivos</strong> a la
            Papelera ({formatBytes(lastBatch.freedBytes)} liberados).
          </span>
          {lastBatch.failed.length > 0 && (
            <span className="text-xs text-amber-300">
              {lastBatch.failed.length} no se pudieron mover
            </span>
          )}
        </div>
      )}

      {/* Live 3-Stage Progress */}
      {isRunning && progress && (
        <section className="rounded-2xl border border-zinc-700/80 bg-zinc-900/70 p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-100" />
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  {progress.stageLabel}
                </p>
                <p className="mt-0.5 max-w-xl truncate font-mono text-[11px] text-zinc-500">
                  {progress.currentPath || "Procesando candidatos en paralelo..."}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              {formatDuration(progress.elapsedMs)}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2">
            {[
              { id: "scanning", label: "1 · Tamaño exacto" },
              { id: "partial_hash", label: "2 · Hash parcial" },
              { id: "full_hash", label: "3 · BLAKE3 completo" },
            ].map((s) => {
              const active = progress.stage === s.id;
              return (
                <div
                  key={s.id}
                  className={`rounded-lg border px-3 py-2 font-mono text-xs transition-colors ${
                    active
                      ? "border-zinc-500 bg-zinc-800 text-zinc-100"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-500"
                  }`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between font-mono text-xs tabular-nums text-zinc-400">
            <span>
              Procesados: {formatNumber(progress.processed)}
              {progress.total > 0 ? ` / ${formatNumber(progress.total)}` : ""}
            </span>
            {progress.total > 0 && (
              <span>
                {Math.min(
                  100,
                  Math.round((progress.processed / progress.total) * 100),
                )}
                %
              </span>
            )}
          </div>
        </section>
      )}

      {/* Results */}
      {!isRunning && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <p className="text-[11px] text-zinc-500">Espacio recuperable</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-50">
                {formatBytes(result.totalWastedBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <p className="text-[11px] text-zinc-500">Grupos duplicados</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-50">
                {formatNumber(result.totalGroups)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <p className="text-[11px] text-zinc-500">Copias redundantes</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-50">
                {formatNumber(result.totalDuplicateFiles)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <p className="text-[11px] text-zinc-500">Tiempo total</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-50">
                {formatDuration(result.durationMs)}
              </p>
            </div>
          </div>

          {result.groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/30 py-14 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <p className="mt-3 text-sm font-medium text-zinc-100">
                No se encontraron archivos duplicados
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Se analizaron {formatNumber(result.scannedFiles)} archivos con
                umbral mínimo de {formatBytes(minSizeBytes, 0)}.
              </p>
            </div>
          ) : (
            <>
              {/* Smart selection toolbar */}
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={selectKeepOldest}
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                  >
                    Conservar más antiguo
                  </button>
                  <button
                    type="button"
                    onClick={selectKeepNewest}
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                  >
                    Conservar más reciente
                  </button>
                  {selectedPaths.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearSelection();
                        setConfirmTrash(false);
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-100"
                    >
                      Limpiar ({selectedPaths.length})
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  {fullySelectedGroups > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-950/40 px-2.5 py-1 text-[11px] text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      {fullySelectedGroups} grupo(s) con todas las copias
                      marcadas
                    </span>
                  )}

                  {confirmTrash ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isTrashing}
                        onClick={() => void handleConfirmTrash()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {isTrashing
                          ? "Moviendo..."
                          : `Confirmar (${formatBytes(selectedBytes)})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmTrash(false)}
                        className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={selectedPaths.length === 0}
                      onClick={() => setConfirmTrash(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-35"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Papelera ({selectedPaths.length} ·{" "}
                      {formatBytes(selectedBytes)})
                    </button>
                  )}
                </div>
              </div>

              {/* Duplicate group cards */}
              <div className="space-y-3">
                {result.groups.slice(0, 100).map((group) => (
                  <div
                    key={group.hash}
                    className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/70 bg-zinc-900/70 px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                        <span className="font-medium text-zinc-100">
                          {group.files[0]?.name}
                        </span>
                        <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                          {group.files.length} copias
                        </span>
                        <span className="hidden items-center gap-1 font-mono text-[10px] text-zinc-600 sm:inline-flex">
                          <Fingerprint className="h-3 w-3" />
                          {group.hash.slice(0, 12)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-zinc-400">
                          {formatBytes(group.size)} c/u
                        </span>
                        <span className="text-amber-300">
                          -{formatBytes(group.wastedBytes)} desperdiciados
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-zinc-800/60">
                      {group.files.map((file, idx) => {
                        const checked = selectedSet.has(file.path);
                        return (
                          <div
                            key={file.path}
                            className={`flex items-center justify-between gap-3 px-4 py-2 text-xs transition-colors ${
                              checked
                                ? "bg-rose-950/20"
                                : "hover:bg-zinc-900/70"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => togglePath(file.path)}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                  checked
                                    ? "border-rose-500 bg-rose-500 text-white"
                                    : "border-zinc-700 bg-zinc-950"
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate font-medium text-zinc-200">
                                    {file.name}
                                  </span>
                                  {idx === 0 && (
                                    <span className="shrink-0 rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                      Más antiguo
                                    </span>
                                  )}
                                </div>
                                <p className="truncate font-mono text-[11px] text-zinc-500">
                                  {file.parentDir}
                                </p>
                              </div>
                            </button>

                            <span className="hidden shrink-0 font-mono text-[11px] text-zinc-500 sm:inline">
                              {formatDate(file.modifiedMs)}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                void tauriApi.revealInExplorer(file.path)
                              }
                              title="Mostrar en Explorador"
                              className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {result.groups.length > 100 && (
                  <p className="text-center text-xs text-zinc-500">
                    Mostrando los 100 grupos de mayor impacto de{" "}
                    {formatNumber(result.groups.length)} totales.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
