import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Eraser,
  HardDrive,
  Loader2,
  PieChart,
  Power,
  RefreshCw,
  Square,
  Usb,
  Zap,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  formatNumber,
  getUsageAccent,
} from "../lib/format";
import { tauriApi } from "../lib/tauri";
import type {
  CleanProgress,
  CleanScanResult,
  DriveInfo,
  NavSection,
} from "../types/kanso";
import { KansoLogo } from "./KansoLogo";

const SHORTCUTS: Array<{
  section: NavSection;
  label: string;
  icon: typeof PieChart;
}> = [
  { section: "analyzer", label: "Analizador", icon: PieChart },
  { section: "duplicates", label: "Duplicados", icon: Copy },
  { section: "cleaner", label: "Limpieza", icon: Eraser },
];

export function TrayPopover() {
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [loadingDrives, setLoadingDrives] = useState(true);

  const [isChecking, setIsChecking] = useState(false);
  const [progress, setProgress] = useState<CleanProgress | null>(null);
  const [quickResult, setQuickResult] = useState<CleanScanResult | null>(null);
  const [checkedDrive, setCheckedDrive] = useState<string | null>(null);

  const primaryDrive = drives[0]?.mountPoint ?? "C:\\";

  const loadDrives = async () => {
    setLoadingDrives(true);
    try {
      const list = await tauriApi.listDrives();
      setDrives(list);
    } finally {
      setLoadingDrives(false);
    }
  };

  useEffect(() => {
    void loadDrives();
    let unlisten: (() => void) | undefined;

    listen("kanso:tray-refresh", () => {
      void loadDrives();
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      unlisten?.();
    };
  }, []);

  const handleQuickCheck = async () => {
    setIsChecking(true);
    setQuickResult(null);
    setCheckedDrive(primaryDrive);
    setProgress({
      scannedDirs: 0,
      foundItems: 0,
      foundBytes: 0,
      currentPath: primaryDrive,
      elapsedMs: 0,
    });

    try {
      const res = await tauriApi.scanCleaner(primaryDrive, 30, (p) => {
        setProgress(p);
      });
      setQuickResult(res);
    } catch {
      // Cancelled or inaccessible
    } finally {
      setIsChecking(false);
      setProgress(null);
    }
  };

  const handleCancelCheck = async () => {
    try {
      await tauriApi.cancelCleaner();
    } catch {
      // Ignore if finished
    }
  };

  const handleReviewResults = async () => {
    if (quickResult && checkedDrive) {
      await tauriApi.openCleanerWithResult(checkedDrive, quickResult);
    } else {
      await tauriApi.openMainWindow("cleaner");
    }
  };

  return (
    <div className="flex h-full select-none flex-col justify-between border border-kanso-border bg-kanso-base p-3.5 text-kanso-ink">
      <div className="space-y-3">
        <header className="flex items-center justify-between border-b border-kanso-border pb-2.5">
          <div className="flex items-center gap-2">
            <KansoLogo className="h-[18px] w-[18px]" />
            <span className="text-xs font-semibold tracking-tight text-kanso-ink">
              Kanso
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void loadDrives()}
              title="Actualizar discos"
              className="rounded-lg p-1.5 text-kanso-muted transition-colors hover:bg-white/[0.06] hover:text-kanso-ink"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingDrives ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={() => void tauriApi.quitApp()}
              title="Salir de Kanso"
              className="rounded-lg p-1.5 text-kanso-muted transition-colors hover:bg-rose-950/70 hover:text-rose-400"
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Live Drives */}
        <section className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-kanso-subtle">
            Unidades
          </p>
          <div className="space-y-1.5">
            {drives.slice(0, 2).map((drive) => {
              const accent = getUsageAccent(drive.usagePercent);
              const Icon = drive.isRemovable ? Usb : HardDrive;

              return (
                <button
                  key={drive.mountPoint}
                  type="button"
                  onClick={() => void tauriApi.openMainWindow("analyzer")}
                  className="w-full rounded-lg border border-kanso-border bg-kanso-surface px-3 py-2 text-left transition-colors hover:border-white/[0.14] hover:bg-kanso-elevated"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-kanso-ink">
                      <Icon className="h-3.5 w-3.5 text-kanso-forest-soft" />
                      {drive.name} ({drive.mountPoint.replace(/\\$/, "")})
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-kanso-muted">
                      {drive.usagePercent.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-kanso-base">
                    <div
                      className={`h-full rounded-full ${accent.bar}`}
                      style={{ width: `${Math.min(100, drive.usagePercent)}%` }}
                    />
                  </div>
                  <p className="mt-1 font-mono text-[10px] tabular-nums text-kanso-subtle">
                    {formatBytes(drive.availableBytes)} libres de{" "}
                    {formatBytes(drive.totalBytes)}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Inline Quick Check — runs directly inside the mini popover */}
        <section className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-kanso-subtle">
            Chequeo rápido
          </p>

          <div className="rounded-lg border border-kanso-border bg-kanso-surface p-3">
            {isChecking && progress ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-kanso-ink">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-kanso-gold" />
                    Analizando {primaryDrive}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCancelCheck()}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-rose-400 transition-colors hover:bg-rose-950/60"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                    Detener
                  </button>
                </div>

                <p className="truncate font-mono text-[10px] text-kanso-subtle">
                  {progress.currentPath}
                </p>

                <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-kanso-muted">
                  <span>
                    {formatNumber(progress.foundItems)} detectados (
                    {formatBytes(progress.foundBytes)})
                  </span>
                  <span>{formatDuration(progress.elapsedMs)}</span>
                </div>
              </div>
            ) : quickResult ? (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {quickResult.items.length === 0 ? (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-kanso-forest-soft">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Disco impecable
                      </p>
                    ) : (
                      <>
                        <p className="font-mono text-base font-semibold tabular-nums text-kanso-gold">
                          {formatBytes(quickResult.totalReclaimableBytes)}
                        </p>
                        <p className="text-[11px] text-kanso-muted">
                          {formatNumber(quickResult.items.length)} elementos
                          recuperables en {checkedDrive}
                        </p>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleQuickCheck()}
                    title="Volver a chequear"
                    className="rounded-md p-1 text-kanso-subtle transition-colors hover:bg-white/[0.06] hover:text-kanso-ink"
                  >
                    <RefreshCw className="h-3 w-3" />
                  </button>
                </div>

                {quickResult.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleReviewResults()}
                    className="btn-secondary h-7 w-full text-[11px]"
                  >
                    Revisar y limpiar
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-kanso-ink">
                    Espacio recuperable
                  </p>
                  <p className="mt-0.5 text-[10px] text-kanso-subtle">
                    Detectá cachés e instaladores en {primaryDrive}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleQuickCheck()}
                  className="btn-secondary shrink-0 px-2.5 text-[11px]"
                >
                  <Zap className="h-3 w-3 text-kanso-gold" />
                  Chequear
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Compact horizontal jump bar */}
        <section className="grid grid-cols-3 gap-1.5">
          {SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.section}
                type="button"
                onClick={() => void tauriApi.openMainWindow(item.section)}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-kanso-border bg-kanso-surface/70 py-2 text-[11px] text-kanso-muted transition-colors hover:border-white/[0.14] hover:bg-kanso-elevated hover:text-kanso-ink"
              >
                <Icon className="h-3.5 w-3.5 text-kanso-forest-soft" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </section>
      </div>

      <button
        type="button"
        onClick={() => void tauriApi.openMainWindow()}
        className="btn-primary mt-3 w-full"
      >
        Abrir panel completo
        <ArrowUpRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
