import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  ArrowUpRight,
  Copy,
  HardDrive,
  PieChart,
  Power,
  RefreshCw,
  Sparkles,
  Usb,
} from "lucide-react";
import { formatBytes, getUsageAccent } from "../lib/format";
import { tauriApi } from "../lib/tauri";
import type { DriveInfo, NavSection } from "../types/kanso";
import { KansoLogo } from "./KansoLogo";

const QUICK_ACTIONS: Array<{
  section: NavSection;
  label: string;
  desc: string;
  icon: typeof PieChart;
}> = [
  {
    section: "analyzer",
    label: "Analizador visual",
    desc: "Mapa Treemap de tus discos",
    icon: PieChart,
  },
  {
    section: "duplicates",
    label: "Buscar duplicados",
    desc: "Motor BLAKE3 en 3 etapas",
    icon: Copy,
  },
  {
    section: "cleaner",
    label: "Limpieza segura",
    desc: "Cachés, instaladores y vacías",
    icon: Sparkles,
  },
];

export function TrayPopover() {
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDrives = async () => {
    setLoading(true);
    try {
      const list = await tauriApi.listDrives();
      setDrives(list);
    } finally {
      setLoading(false);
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

  return (
    <div className="flex h-full select-none flex-col justify-between border border-kanso-border bg-kanso-base p-3.5 text-kanso-ink">
      <div className="space-y-3.5 overflow-y-auto">
        <header className="flex items-center justify-between border-b border-kanso-border pb-2.5">
          <div className="flex items-center gap-2">
            <KansoLogo className="h-5 w-5" />
            <div>
              <p className="text-xs font-semibold leading-none text-kanso-ink">
                Kanso
              </p>
              <p className="mt-0.5 text-[10px] text-kanso-subtle">
                Acceso rápido
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void loadDrives()}
              title="Actualizar discos"
              className="rounded-lg p-1.5 text-kanso-muted transition-colors hover:bg-kanso-elevated hover:text-kanso-ink"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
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

        <section className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-kanso-subtle">
            Unidades
          </p>
          <div className="space-y-1.5">
            {drives.slice(0, 3).map((drive) => {
              const accent = getUsageAccent(drive.usagePercent);
              const Icon = drive.isRemovable ? Usb : HardDrive;

              return (
                <button
                  key={drive.mountPoint}
                  type="button"
                  onClick={() => void tauriApi.openMainWindow("analyzer")}
                  className="w-full rounded-xl border border-kanso-border bg-kanso-surface p-2.5 text-left transition-colors hover:border-kanso-forest/50 hover:bg-kanso-elevated"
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

        <section className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-kanso-subtle">
            Acciones rápidas
          </p>
          <div className="space-y-1">
            {QUICK_ACTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.section}
                  type="button"
                  onClick={() => void tauriApi.openMainWindow(item.section)}
                  className="group flex w-full items-center justify-between rounded-xl border border-kanso-border/80 bg-kanso-surface/70 px-3 py-2 text-left transition-colors hover:border-kanso-forest/45 hover:bg-kanso-elevated"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-kanso-forest-soft" />
                    <div>
                      <p className="text-xs font-medium text-kanso-ink">
                        {item.label}
                      </p>
                      <p className="text-[10px] text-kanso-subtle">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-kanso-subtle transition-colors group-hover:text-kanso-gold" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <button
        type="button"
        onClick={() => void tauriApi.openMainWindow()}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-kanso-gold py-2 text-xs font-semibold text-kanso-base transition-colors hover:bg-kanso-gold-hover"
      >
        Abrir panel completo
        <ArrowUpRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
