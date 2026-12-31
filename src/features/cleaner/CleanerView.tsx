import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eraser,
  FolderOpen,
  FolderX,
  PackageOpen,
  Square,
  Trash2,
} from "lucide-react";
import { ConfirmTrashModal } from "../../components/ConfirmTrashModal";
import { LoadingStage } from "../../components/LoadingStage";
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
  const progress = useCleanerStore((s) => s.progress);
  const resultsByDrive = useCleanerStore((s) => s.resultsByDrive);
  const selectedPaths = useCleanerStore((s) => s.selectedPaths);
  const isTrashing = useCleanerStore((s) => s.isTrashing);
  const lastBatch = useCleanerStore((s) => s.lastBatch);
  const error = useCleanerStore((s) => s.error);
  const runScan = useCleanerStore((s) => s.runScan);
  const cancelScan = useCleanerStore((s) => s.cancelScan);
  const togglePath = useCleanerStore((s) => s.togglePath);
  const selectPaths = useCleanerStore((s) => s.selectPaths);
  const clearSelection = useCleanerStore((s) => s.clearSelection);
  const trashSelected = useCleanerStore((s) => s.trashSelected);

  const driveKey = selectedDrive?.trim().toUpperCase() ?? "";
  const result = driveKey ? (resultsByDrive[driveKey] ?? null) : null;

  const [confirmTrash, setConfirmTrash] = useState(false);

  useEffect(() => {
    clearSelection();
    setActiveCategory("all");
    setConfirmTrash(false);
  }, [driveKey, clearSelection, setActiveCategory]);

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

  const allVisibleSelected =
    visibleItems.length > 0 &&
    visibleItems.every((item) => selectedSet.has(item.path));

  const handleToggleAllVisible = () => {
    if (allVisibleSelected) {
      clearSelection();
      setConfirmTrash(false);
    } else {
      selectPaths(visibleItems.map((i) => i.path));
    }
  };

  const handleConfirmTrash = async () => {
    if (!selectedDrive) return;
    const batch = await trashSelected(selectedDrive);
    setConfirmTrash(false);
    if (batch && batch.trashedPaths.length > 0) {
      void refreshDrives();
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-kanso-border/70 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-kanso-ink">
            Limpieza
          </h1>
          <p className="mt-0.5 text-xs text-kanso-muted">
            Detecta cachés regenerables, instaladores olvidados y carpetas
            vacías sin tocar el sistema
          </p>
        </div>
      </div>

      {/* Control bar */}
      <section className="rounded-xl border border-kanso-border bg-kanso-surface p-4">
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
              <div className="segmented-track mt-1">
                {AGE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={isScanning}
                    onClick={() => setMinAgeDays(preset.days)}
                    className={`segmented-item ${
                      minAgeDays === preset.days
                        ? "bg-kanso-forest text-white shadow-sm"
                        : "text-kanso-muted hover:text-kanso-ink"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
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
              disabled={!selectedDrive}
              onClick={() => selectedDrive && void runScan(selectedDrive)}
              className="btn-primary"
            >
              <Eraser className="h-4 w-4" />
              Analizar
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
        <div className="flex items-center justify-between rounded-xl border border-kanso-forest/40 bg-kanso-forest/15 px-4 py-3 text-sm text-kanso-ink">
          <span className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-kanso-forest-soft" />
            Se enviaron{" "}
            <strong>{lastBatch.trashedPaths.length} elementos</strong> a la
            Papelera ({formatBytes(lastBatch.freedBytes)} recuperados).
          </span>
          {lastBatch.failed.length > 0 && (
            <span className="text-xs text-kanso-gold">
              {lastBatch.failed.length} en uso o bloqueados
            </span>
          )}
        </div>
      )}

      {/* Branded Kanso loading screen with live path streaming */}
      {isScanning && (
        <LoadingStage
          title={`Analizando ${selectedDrive ?? "la unidad"}...`}
          subtitle={
            progress?.currentPath ||
            "Recorriendo carpetas de desarrollo, Descargas y directorios vacíos..."
          }
          meta={
            progress
              ? `${formatNumber(progress.scannedDirs)} carpetas · ${formatNumber(progress.foundItems)} detectados (${formatBytes(progress.foundBytes)}) · ${formatDuration(progress.elapsedMs)}`
              : undefined
          }
        />
      )}

      {/* Idle preview cards */}
      {!isScanning && !result && (
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-kanso-subtle">
            Qué analiza Kanso en {selectedDrive ?? "tu equipo"}
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              {
                icon: PackageOpen,
                title: "Cachés de desarrollo",
                desc: "Carpetas node_modules, .next, dist, target, .venv y __pycache__ que se pueden regenerar.",
              },
              {
                icon: Trash2,
                title: "Instaladores olvidados",
                desc: "Archivos .exe, .msi, .iso y comprimidos pesados (.zip, .rar, .7z) que quedaron olvidados.",
              },
              {
                icon: FolderX,
                title: "Carpetas vacías",
                desc: "Directorios residuales de programas o proyectos viejos sin archivos internos.",
              },
            ].map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.title}
                  className="rounded-xl border border-kanso-border bg-kanso-surface/65 p-4"
                >
                  <Icon className="h-4 w-4 text-kanso-forest-soft" />
                  <p className="mt-3 text-sm font-medium text-kanso-ink">
                    {cat.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-kanso-muted">
                    {cat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <Eraser className="h-5 w-5 text-kanso-subtle/60" />
            <p className="mt-3 text-xs font-medium text-kanso-muted">
              Todavía no se ejecutó ningún análisis en {selectedDrive ?? "esta unidad"}
            </p>
            <p className="mt-1 max-w-md text-[11px] text-kanso-subtle">
              Presioná <span className="text-kanso-ink">Analizar</span> para
              listar los elementos disponibles y decidir cuáles enviar a la
              Papelera.
            </p>
          </div>
        </section>
      )}

      {/* Results — 100% Option 3 Matte Black + Forest Green + Bright Gold */}
      {!isScanning && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {result.categories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id] ?? Eraser;
              const isSelected = activeCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setActiveCategory(isSelected ? "all" : cat.id)
                  }
                  className={`rounded-xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-white/[0.16] bg-kanso-elevated shadow-sm"
                      : "border-kanso-border bg-kanso-surface hover:border-white/[0.12] hover:bg-kanso-elevated/70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`h-4 w-4 ${
                        isSelected
                          ? "text-kanso-gold"
                          : "text-kanso-forest-soft"
                      }`}
                    />
                    <span className="font-mono text-xs text-kanso-subtle">
                      {formatNumber(cat.itemCount)} elem.
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium text-kanso-ink">
                    {cat.title}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-kanso-muted">
                    {cat.description}
                  </p>
                  <p className="mt-3 font-mono text-base font-semibold tabular-nums text-kanso-gold">
                    {cat.id === "empty_dirs"
                      ? `${cat.itemCount} vacías`
                      : formatBytes(cat.totalBytes)}
                  </p>
                </button>
              );
            })}
          </div>

          {result.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
              <CheckCircle2 className="h-6 w-6 text-kanso-forest-soft" />
              <p className="mt-3 text-sm font-medium text-kanso-ink">
                Tu unidad está impecable
              </p>
              <p className="mt-1 font-mono text-[11px] text-kanso-subtle">
                Sin elementos con antigüedad de {minAgeDays}+ días ·{" "}
                {formatDuration(result.durationMs)}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-kanso-border bg-kanso-surface">
              {/* Integrated table header — never awkwardly floats over rows */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kanso-border bg-kanso-elevated/80 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleToggleAllVisible}
                    className="flex items-center gap-2 text-kanso-ink transition-colors hover:text-kanso-gold"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                        allVisibleSelected
                          ? "border-kanso-forest bg-kanso-forest text-white"
                          : "border-kanso-border bg-kanso-base"
                      }`}
                    >
                      {allVisibleSelected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="font-medium">
                      {allVisibleSelected
                        ? "Deseleccionar todos"
                        : `Seleccionar visibles (${visibleItems.length})`}
                    </span>
                  </button>

                  {activeCategory !== "all" && (
                    <button
                      type="button"
                      onClick={() => setActiveCategory("all")}
                      className="inline-flex items-center gap-1 text-[11px] text-kanso-muted transition-colors hover:text-kanso-gold"
                    >
                      <span>
                        {result.categories.find((c) => c.id === activeCategory)
                          ?.title ?? activeCategory}
                      </span>
                      <span className="text-kanso-subtle">×</span>
                    </button>
                  )}
                </div>

                <span className="font-mono text-[11px] tabular-nums text-kanso-subtle">
                  {formatBytes(result.totalReclaimableBytes)} recuperables ·{" "}
                  {formatDuration(result.durationMs)}
                </span>
              </div>

              <div className="divide-y divide-kanso-border/60">
                {visibleItems.map((item) => {
                  const checked = selectedSet.has(item.path);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition-colors ${
                        checked
                          ? "bg-kanso-forest/15"
                          : "hover:bg-kanso-elevated/60"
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
                              ? "border-kanso-forest bg-kanso-forest text-white"
                              : "border-kanso-border bg-kanso-base"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-kanso-ink">
                              {item.name}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-kanso-subtle">
                              ·{" "}
                              {item.ageDays === 0
                                ? "hoy"
                                : `hace ${item.ageDays}d`}
                            </span>
                          </div>
                          <p className="truncate font-mono text-[11px] text-kanso-subtle">
                            {item.parentLabel}
                          </p>
                        </div>
                      </button>

                      <span className="w-24 shrink-0 text-right font-mono font-medium tabular-nums text-kanso-ink">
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
                        className="rounded-lg p-1.5 text-kanso-subtle transition-colors hover:bg-kanso-elevated hover:text-kanso-gold"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clean bottom action dock — ONLY appears when items are actually selected */}
      {selectedPaths.length > 0 && (
        <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-xl border border-white/[0.12] bg-kanso-elevated/95 px-4 py-2.5 shadow-2xl shadow-black/70 backdrop-blur">
          <div className="text-xs">
            <span className="font-medium text-kanso-ink">
              {selectedPaths.length}{" "}
              {selectedPaths.length === 1 ? "elemento" : "elementos"}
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
        isLoading={isTrashing}
        onCancel={() => setConfirmTrash(false)}
        onConfirm={() => void handleConfirmTrash()}
      />
    </div>
  );
}
