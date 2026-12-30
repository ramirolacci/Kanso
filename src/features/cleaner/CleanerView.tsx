import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FolderOpen,
  FolderX,
  Loader2,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  formatNumber,
} from "../../lib/format";
import { tauriApi } from "../../lib/tauri";
import { useAppStore } from "../../stores/useAppStore";
import { useCleanerStore } from "../../stores/useCleanerStore";

const AGE_PRESETS = [
  { label: "Todos", days: 0 },
  { label: "14+ días", days: 14 },
  { label: "30+ días", days: 30 },
  { label: "90+ días", days: 90 },
] as const;

const CATEGORY_ICONS: Record<string, typeof PackageOpen> = {
  dev_cache: PackageOpen,
  old_installers: Trash2,
  empty_dirs: FolderX,
};

export function CleanerView() {
  const selectedDrive = useAppStore((s) => s.selectedDrive);
  const refreshDrives = useAppStore((s) => s.refreshDrives);

  const minAgeDays = useCleanerStore((s) => s.minAgeDays);
  const setMinAgeDays = useCleanerStore((s) => s.setMinAgeDays);
  const activeCategory = useCleanerStore((s) => s.activeCategory);
  const setActiveCategory = useCleanerStore((s) => s.setActiveCategory);
  const isScanning = useCleanerStore((s) => s.isScanning);
  const result = useCleanerStore((s) => s.result);
  const selectedPaths = useCleanerStore((s) => s.selectedPaths);
  const isTrashing = useCleanerStore((s) => s.isTrashing);
  const lastBatch = useCleanerStore((s) => s.lastBatch);
  const error = useCleanerStore((s) => s.error);
  const runScan = useCleanerStore((s) => s.runScan);
  const togglePath = useCleanerStore((s) => s.togglePath);
  const selectPaths = useCleanerStore((s) => s.selectPaths);
  const clearSelection = useCleanerStore((s) => s.clearSelection);
  const trashSelected = useCleanerStore((s) => s.trashSelected);

  const [confirmTrash, setConfirmTrash] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedPaths), [selectedPaths]);

  const visibleItems = useMemo(() => {
    if (!result) return [];
    if (activeCategory === "all") return result.items;
    return result.items.filter((i) => i.category === activeCategory);
  }, [result, activeCategory]);

  const selectedBytes = useMemo(() => {
    if (!result) return 0;
    return result.items
      .filter((i) => selectedSet.has(i.path))
      .reduce((acc, i) => acc + i.size, 0);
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
            Limpieza Inteligente
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-kanso-ink">
            Basura segura, control total
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-kanso-forest/35 bg-kanso-forest/15 px-3 py-1.5 text-xs text-kanso-forest-soft">
          <ShieldCheck className="h-3.5 w-3.5" />
          Todo pasa por la Papelera · Cero archivos de Windows
        </span>
      </div>

      {/* Control bar */}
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
              <p className="text-[11px] text-kanso-subtle">Antigüedad mínima</p>
              <div className="mt-1 flex items-center gap-1">
                {AGE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={isScanning}
                    onClick={() => setMinAgeDays(preset.days)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-xs transition-colors ${
                      minAgeDays === preset.days
                        ? "bg-kanso-forest font-medium text-white"
                        : "border border-kanso-border bg-kanso-base text-kanso-muted hover:text-kanso-ink"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!selectedDrive || isScanning}
            onClick={() => selectedDrive && void runScan(selectedDrive)}
            className="inline-flex items-center gap-2 rounded-xl bg-kanso-gold px-4 py-2.5 text-sm font-semibold text-kanso-base transition-colors hover:bg-kanso-gold-hover disabled:opacity-50"
          >
            {isScanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analizando...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analizar {selectedDrive?.replace(/\\$/, "")}
              </>
            )}
          </button>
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
            <strong>{lastBatch.trashedPaths.length} elementos</strong> a la
            Papelera ({formatBytes(lastBatch.freedBytes)} recuperados).
          </span>
          {lastBatch.failed.length > 0 && (
            <span className="text-xs text-amber-300">
              {lastBatch.failed.length} en uso o bloqueados
            </span>
          )}
        </div>
      )}

      {/* Results */}
      {!isScanning && result && (
        <div className="space-y-4">
          {/* Category cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {result.categories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id] ?? Sparkles;
              const isSelected = activeCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setActiveCategory(isSelected ? "all" : cat.id)
                  }
                  className={`rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-zinc-500 bg-zinc-900"
                      : "border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700 hover:bg-zinc-900/70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-4 w-4 text-zinc-300" />
                    <span className="font-mono text-xs text-zinc-500">
                      {formatNumber(cat.itemCount)} elem.
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium text-zinc-100">
                    {cat.title}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                    {cat.description}
                  </p>
                  <p className="mt-3 font-mono text-base font-semibold tabular-nums text-zinc-100">
                    {cat.id === "empty_dirs"
                      ? `${cat.itemCount} vacías`
                      : formatBytes(cat.totalBytes)}
                  </p>
                </button>
              );
            })}
          </div>

          {result.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/30 py-14 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <p className="mt-3 text-sm font-medium text-zinc-100">
                Tu unidad está impecable
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                No se detectó basura segura con antigüedad de {minAgeDays}+ días
                ({formatDuration(result.durationMs)}).
              </p>
            </div>
          ) : (
            <>
              {/* Selection bar */}
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      selectPaths(visibleItems.map((i) => i.path))
                    }
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                  >
                    Seleccionar visibles ({visibleItems.length})
                  </button>
                  {activeCategory !== "all" && (
                    <button
                      type="button"
                      onClick={() => setActiveCategory("all")}
                      className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-100"
                    >
                      Ver todas
                    </button>
                  )}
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
                  <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                    {formatDuration(result.durationMs)}
                  </span>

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
                          ? "Limpiando..."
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

              {/* Items table */}
              <div className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40">
                <div className="divide-y divide-zinc-800/60">
                  {visibleItems.map((item) => {
                    const checked = selectedSet.has(item.path);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition-colors ${
                          checked ? "bg-rose-950/20" : "hover:bg-zinc-900/80"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => togglePath(item.path)}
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
                              <span className="truncate font-medium text-zinc-100">
                                {item.name}
                              </span>
                              <span className="shrink-0 rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                                {item.ageDays === 0
                                  ? "hoy"
                                  : `hace ${item.ageDays}d`}
                              </span>
                            </div>
                            <p className="truncate font-mono text-[11px] text-zinc-500">
                              {item.parentLabel}
                            </p>
                          </div>
                        </button>

                        <span className="w-24 shrink-0 text-right font-mono font-medium tabular-nums text-zinc-200">
                          {item.category === "empty_dirs"
                            ? "Vacía"
                            : formatBytes(item.size)}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            void tauriApi.revealInExplorer(item.path)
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
            </>
          )}
        </div>
      )}
    </div>
  );
}
