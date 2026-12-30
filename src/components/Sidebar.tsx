import { motion } from "motion/react";
import {
  Copy,
  Cpu,
  HardDrive,
  PieChart,
  RefreshCw,
  Sparkles,
  Usb,
} from "lucide-react";
import { formatBytes, getUsageAccent } from "../lib/format";
import { useAppStore } from "../stores/useAppStore";
import type { NavSection } from "../types/kanso";

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  subtitle: string;
  icon: typeof PieChart;
}> = [
  {
    id: "analyzer",
    label: "Analizador",
    subtitle: "Mapa visual de disco",
    icon: PieChart,
  },
  {
    id: "duplicates",
    label: "Duplicados",
    subtitle: "Archivos idénticos",
    icon: Copy,
  },
  {
    id: "cleaner",
    label: "Limpieza",
    subtitle: "Basura segura",
    icon: Sparkles,
  },
];

export function Sidebar() {
  const activeSection = useAppStore((s) => s.activeSection);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const drives = useAppStore((s) => s.drives);
  const selectedDrive = useAppStore((s) => s.selectedDrive);
  const setSelectedDrive = useAppStore((s) => s.setSelectedDrive);
  const isLoadingDrives = useAppStore((s) => s.isLoadingDrives);
  const refreshDrives = useAppStore((s) => s.refreshDrives);
  const health = useAppStore((s) => s.health);

  return (
    <aside className="flex w-64 shrink-0 select-none flex-col justify-between border-r border-zinc-800/80 bg-zinc-950/80 p-3">
      <div className="space-y-6 overflow-y-auto pr-0.5">
        <nav aria-label="Navegación principal" className="space-y-1">
          <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-widest text-zinc-500">
            Herramientas
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  isActive
                    ? "text-zinc-50"
                    : "text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-200"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="kanso-active-nav"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-zinc-700/70 bg-zinc-900"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" />
                <div className="relative z-10 min-w-0">
                  <p className="truncate text-sm font-medium leading-tight">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <section aria-label="Unidades conectadas" className="space-y-2">
          <div className="flex items-center justify-between px-2.5">
            <p className="text-[10px] font-medium uppercase tracking-widest text-zinc-500">
              Unidades ({drives.length})
            </p>
            <button
              type="button"
              onClick={() => void refreshDrives()}
              disabled={isLoadingDrives}
              title="Actualizar discos"
              className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-200 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isLoadingDrives ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            {drives.map((drive) => {
              const isSelected = drive.mountPoint === selectedDrive;
              const accent = getUsageAccent(drive.usagePercent);
              const DriveIcon = drive.isRemovable ? Usb : HardDrive;

              return (
                <button
                  key={drive.mountPoint}
                  type="button"
                  onClick={() => setSelectedDrive(drive.mountPoint)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                    isSelected
                      ? "border-zinc-700 bg-zinc-900/90"
                      : "border-zinc-800/60 bg-zinc-950/60 hover:border-zinc-700/70 hover:bg-zinc-900/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <DriveIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="truncate text-xs font-medium text-zinc-100">
                        {drive.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                      {drive.mountPoint.replace(/\\$/, "")}
                    </span>
                  </div>

                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${accent.bar}`}
                      style={{ width: `${Math.min(100, drive.usagePercent)}%` }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-zinc-500">
                    <span>{formatBytes(drive.availableBytes)} libres</span>
                    <span>{drive.usagePercent.toFixed(0)}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <footer className="mt-3 border-t border-zinc-800/70 pt-3">
        <div className="flex items-center justify-between rounded-lg bg-zinc-900/60 px-2.5 py-2 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Rust Core
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
            <Cpu className="h-3 w-3" />
            {health ? `${health.cpuCores} hilos` : "..."}
          </span>
        </div>
      </footer>
    </aside>
  );
}
