import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Fingerprint,
  Folder,
  FolderOpen,
  HardDrive,
  Loader2,
  ScanSearch,
  Square,
  Trash2,
} from "lucide-react";
import { ConfirmTrashModal } from "../../components/ConfirmTrashModal";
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
  const quickFolders = useAppStore((s) => s.quickFolders);
  const refreshDrives = useAppStore((s) => s.refreshDrives);

  const minSizeBytes = useDedupStore((s) => s.minSizeBytes);
  const setMinSizeBytes = useDedupStore((s) => s.setMinSizeBytes);
  const isRunning = useDedupStore((s) => s.isRunning);
  const progress = useDedupStore((s) => s.progress);
  const resultsByDrive = useDedupStore((s) => s.resultsByDrive);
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

  const driveKey = selectedDrive?.trim().toUpperCase() ?? "";
  const result = driveKey ? (resultsByDrive[driveKey] ?? null) : null;

  const [confirmTrash, setConfirmTrash] = useState(false);

  useEffect(() => {
    clearSelection();
    setConfirmTrash(false);
  }, [driveKey, clearSelection]);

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
    if (!selectedDrive) return;
    const batch = await trashSelected(selectedDrive);
    setConfirmTrash(false);
    if (batch && batch.trashedPaths.length > 0) {
      void refreshDrives();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-kanso-border/70 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-kanso-ink">
            Duplicados
          </h1>
          <p className="mt-0.5 text-xs text-kanso-muted">
            Detecta archivos 100% idénticos por contenido real · Las carpetas de
            sistema se omiten automáticamente
          </p>
        </div>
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
              <div className="segmented-track mt-1">
                {SIZE_THRESHOLDS.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setMinSizeBytes(t.bytes)}
                    className={`segmented-item ${
                      minSizeBytes === t.bytes
                        ? "bg-kanso-forest text-white shadow-sm"
                        : "text-kanso-muted hover:text-kanso-ink"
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
              className="btn-danger h-9 px-4 text-[13px]"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Cancelar análisis
            </button>
          ) : (
            <button
              type="button"
              disabled={!selectedDrive}
              onClick={() => selectedDrive && void startDedup(selectedDrive)}
              className="btn-primary"
            >
              <ScanSearch className="h-4 w-4" />
              Buscar duplicados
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
        <section className="rounded-xl border border-kanso-forest/40 bg-kanso-surface p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-kanso-gold" />
              <div>
                <p className="text-sm font-medium text-kanso-ink">
                  {progress.stageLabel}
                </p>
                <p className="mt-0.5 max-w-xl truncate font-mono text-[11px] text-kanso-subtle">
                  {progress.currentPath || "Procesando candidatos..."}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs tabular-nums text-kanso-muted">
              {formatDuration(progress.elapsedMs)}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2">
            {[
              { id: "scanning", label: "1 · Tamaño exacto" },
              { id: "partial_hash", label: "2 · Muestreo rápido" },
              { id: "full_hash", label: "3 · Verificación exacta" },
            ].map((s) => {
              const active = progress.stage === s.id;
              return (
                <div
                  key={s.id}
                  className={`rounded-lg border px-3 py-2 font-mono text-xs transition-colors ${
                    active
                      ? "border-kanso-forest bg-kanso-elevated text-kanso-gold"
                      : "border-kanso-border bg-kanso-base text-kanso-subtle"
                  }`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between font-mono text-xs tabular-nums text-kanso-muted">
            <span>
              Procesados: {formatNumber(progress.processed)}
              {progress.total > 0 ? ` / ${formatNumber(progress.total)}` : ""}
            </span>
            {progress.total > 0 && (
              <span className="text-kanso-gold">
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

      {/* Idle workspace — quick folder targets so screen feels purposeful */}
      {!isRunning && !result && (
        <div className="space-y-5">
          {quickFolders.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium uppercase tracking-wider text-kanso-subtle">
                  Buscar en una carpeta puntual
                </h2>
                <span className="text-[11px] text-kanso-subtle">
                  Mucho más rápido que recorrer toda la unidad {selectedDrive}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {quickFolders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => void startDedup(folder.path)}
                    className="group flex flex-col justify-between rounded-xl border border-kanso-border bg-kanso-surface p-3.5 text-left transition-all hover:border-white/[0.14] hover:bg-kanso-elevated"
                  >
                    <div className="flex items-center justify-between">
                      <Folder className="h-4 w-4 text-kanso-forest-soft" />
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
                ))}
              </div>
            </section>
          )}

          <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              {
                num: "01",
                title: "Descarte por tamaño",
                desc: "Ignora al instante cualquier archivo cuyo peso sea único en la carpeta.",
              },
              {
                num: "02",
                title: "Muestreo de extremos",
                desc: "Compara los primeros y últimos 4 KB para filtrar falsos positivos sin leer gigas.",
              },
              {
                num: "03",
                title: "Verificación exacta",
                desc: "Confirma byte a byte los candidatos reales antes de sugerir qué copia conservar.",
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-kanso-border/80 bg-kanso-surface/50 p-4"
              >
                <span className="font-mono text-[11px] font-medium text-kanso-gold">
                  {step.num}
                </span>
                <p className="mt-1.5 text-xs font-medium text-kanso-ink">
                  {step.title}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-kanso-muted">
                  {step.desc}
                </p>
              </div>
            ))}
          </section>

          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Copy className="h-5 w-5 text-kanso-subtle/60" />
            <p className="mt-3 text-xs font-medium text-kanso-muted">
              Todavía no se realizó ninguna búsqueda en{" "}
              {selectedDrive ?? "esta unidad"}
            </p>
            <p className="mt-1 max-w-md text-[11px] text-kanso-subtle">
              Seleccioná una carpeta rápida arriba o presioná{" "}
              <span className="text-kanso-ink">Buscar duplicados</span> para
              encontrar copias idénticas.
            </p>
          </div>

          <p className="flex items-center gap-2 text-[11px] text-kanso-subtle">
            <HardDrive className="h-3.5 w-3.5 text-kanso-forest-soft" />
            Carpetas omitidas por seguridad: Windows, Program Files, ProgramData
            y Papelera.
          </p>
        </div>
      )}

      {/* Results */}
      {!isRunning && result && (
        <div className="space-y-4 pb-20">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-kanso-border bg-kanso-surface p-4">
              <p className="text-[11px] text-kanso-subtle">Espacio recuperable</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-kanso-gold">
                {formatBytes(result.totalWastedBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-kanso-border bg-kanso-surface p-4">
              <p className="text-[11px] text-kanso-subtle">Grupos duplicados</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-kanso-ink">
                {formatNumber(result.totalGroups)}
              </p>
            </div>
            <div className="rounded-xl border border-kanso-border bg-kanso-surface p-4">
              <p className="text-[11px] text-kanso-subtle">Copias redundantes</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-kanso-ink">
                {formatNumber(result.totalDuplicateFiles)}
              </p>
            </div>
            <div className="rounded-xl border border-kanso-border bg-kanso-surface p-4">
              <p className="text-[11px] text-kanso-subtle">Tiempo total</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-kanso-muted">
                {formatDuration(result.durationMs)}
              </p>
            </div>
          </div>

          {result.groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-kanso-border bg-kanso-surface/60 py-14 text-center">
              <CheckCircle2 className="h-8 w-8 text-kanso-forest-soft" />
              <p className="mt-3 text-sm font-medium text-kanso-ink">
                No se encontraron archivos duplicados
              </p>
              <p className="mt-1 text-xs text-kanso-muted">
                Se analizaron {formatNumber(result.scannedFiles)} archivos con
                umbral mínimo de {formatBytes(minSizeBytes, 0)}.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-kanso-border bg-kanso-surface px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      selectedDrive && selectKeepOldest(selectedDrive)
                    }
                    className="rounded-lg border border-kanso-border bg-kanso-base px-3 py-1.5 text-xs text-kanso-ink transition-colors hover:border-kanso-forest/60 hover:text-kanso-gold"
                  >
                    Conservar más antiguo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      selectedDrive && selectKeepNewest(selectedDrive)
                    }
                    className="rounded-lg border border-kanso-border bg-kanso-base px-3 py-1.5 text-xs text-kanso-ink transition-colors hover:border-kanso-forest/60 hover:text-kanso-gold"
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
                      className="rounded-lg px-2.5 py-1.5 text-xs text-kanso-muted hover:text-kanso-ink"
                    >
                      Limpiar ({selectedPaths.length})
                    </button>
                  )}
                </div>

                {fullySelectedGroups > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-kanso-gold/35 bg-kanso-gold/10 px-2.5 py-1 text-[11px] text-kanso-gold">
                    <AlertTriangle className="h-3 w-3" />
                    {fullySelectedGroups} grupo(s) con todas las copias marcadas
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {result.groups.slice(0, 100).map((group) => (
                  <div
                    key={group.hash}
                    className="overflow-hidden rounded-xl border border-kanso-border bg-kanso-surface"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kanso-border bg-kanso-elevated/75 px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Copy className="h-3.5 w-3.5 text-kanso-forest-soft" />
                        <span className="font-medium text-kanso-ink">
                          {group.files[0]?.name}
                        </span>
                        <span className="rounded border border-kanso-border bg-kanso-base px-1.5 py-0.5 font-mono text-[10px] text-kanso-muted">
                          {group.files.length} copias
                        </span>
                        <span className="hidden items-center gap-1 font-mono text-[10px] text-kanso-subtle sm:inline-flex">
                          <Fingerprint className="h-3 w-3" />
                          {group.hash.slice(0, 12)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-kanso-muted">
                          {formatBytes(group.size)} c/u
                        </span>
                        <span className="text-kanso-gold">
                          -{formatBytes(group.wastedBytes)}
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-kanso-border/60">
                      {group.files.map((file, idx) => {
                        const checked = selectedSet.has(file.path);
                        return (
                          <div
                            key={file.path}
                            className={`flex items-center justify-between gap-3 px-4 py-2 text-xs transition-colors ${
                              checked
                                ? "bg-kanso-forest/15"
                                : "hover:bg-kanso-elevated/55"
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
                                    ? "border-kanso-forest bg-kanso-forest text-white"
                                    : "border-kanso-border bg-kanso-base"
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate font-medium text-kanso-ink">
                                    {file.name}
                                  </span>
                                  {idx === 0 && (
                                    <span className="shrink-0 rounded border border-kanso-forest/35 bg-kanso-forest/15 px-1.5 py-0.5 text-[10px] text-kanso-forest-soft">
                                      Más antiguo
                                    </span>
                                  )}
                                </div>
                                <p className="truncate font-mono text-[11px] text-kanso-subtle">
                                  {file.parentDir}
                                </p>
                              </div>
                            </button>

                            <span className="hidden shrink-0 font-mono text-[11px] text-kanso-subtle sm:inline">
                              {formatDate(file.modifiedMs)}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                void tauriApi.revealInExplorer(file.path)
                              }
                              title="Mostrar en Explorador"
                              className="rounded-lg p-1.5 text-kanso-subtle transition-colors hover:bg-kanso-elevated hover:text-kanso-gold"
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
                  <p className="text-center text-xs text-kanso-subtle">
                    Mostrando los 100 grupos de mayor impacto de{" "}
                    {formatNumber(result.groups.length)} totales.
                  </p>
                )}
              </div>

              {selectedPaths.length > 0 && (
                <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-xl border border-white/[0.12] bg-kanso-elevated/95 px-4 py-2.5 shadow-2xl shadow-black/70 backdrop-blur">
                  <div className="text-xs">
                    <span className="font-medium text-kanso-ink">
                      {selectedPaths.length}{" "}
                      {selectedPaths.length === 1 ? "archivo" : "archivos"}
                    </span>
                    <span className="mx-2 text-kanso-border">·</span>
                    <span className="font-mono font-semibold text-kanso-gold">
                      {formatBytes(selectedBytes)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      clearSelection();
                      setConfirmTrash(false);
                    }}
                    className="text-xs text-kanso-muted transition-colors hover:text-kanso-ink"
                  >
                    Deseleccionar
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmTrash(true)}
                    className="btn-primary h-8 px-3.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Enviar a Papelera
                  </button>
                </div>
              )}

              <ConfirmTrashModal
                open={confirmTrash}
                itemCount={selectedPaths.length}
                totalBytes={selectedBytes}
                warningText={
                  fullySelectedGroups > 0
                    ? `Atención: marcaste todas las copias en ${fullySelectedGroups} grupo(s) de duplicados.`
                    : undefined
                }
                isLoading={isTrashing}
                onCancel={() => setConfirmTrash(false)}
                onConfirm={() => void handleConfirmTrash()}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
