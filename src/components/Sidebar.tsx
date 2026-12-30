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
    <aside className="flex w-64 shrink-0 select-none flex-col justify-between border-r border-kanso-border bg-kanso-surface/75 p-3">
      <div className="space-y-6 overflow-y-auto pr-0.5">
        <nav aria-label="Navegación principal" className="space-y-1">
          <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-widest text-kanso-subtle">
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
                    ? "text-kanso-ink"
                    : "text-kanso-muted hover:bg-kanso-elevated/60 hover:text-kanso-ink"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="kanso-active-nav"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-kanso-forest/45 bg-kanso-elevated shadow-sm"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    isActive ? "text-kanso-gold" : "text-kanso-muted"
                  }`}
                />
                <div className="relative z-10 min-w-0">
                  <p className="truncate text-sm font-medium leading-tight">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-kanso-subtle">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <section aria-label="Unidades conectadas" className="space-y-2">
          <div className="flex items-center justify-between px-2.5">
            <p className="text-[10px] font-medium uppercase tracking-widest text-kanso-subtle">
              Unidades ({drives.length})
            </p>
            <button
              type="button"
              onClick={() => void refreshDrives()}
              disabled={isLoadingDrives}
              title="Actualizar discos"
              className="rounded-md p-1 text-kanso-subtle transition-colors hover:bg-kanso-elevated hover:text-kanso-ink disabled:opacity-50"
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
                      ? "border-kanso-forest/55 bg-kanso-elevated"
                      : "border-kanso-border/70 bg-kanso-base/60 hover:border-kanso-forest/35 hover:bg-kanso-elevated/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <DriveIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected
                            ? "text-kanso-forest-soft"
                            : "text-kanso-muted"
                        }`}
                      />
                      <span className="truncate text-xs font-medium text-kanso-ink">
                        {drive.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-kanso-muted">
                      {drive.mountPoint.replace(/\\$/, "")}
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-kanso-base">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${accent.bar}`}
                      style={{ width: `${Math.min(100, drive.usagePercent)}%` }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-kanso-subtle">
                    <span>{formatBytes(drive.availableBytes)} libres</span>
                    <span className="text-kanso-muted">
                      {drive.usagePercent.toFixed(0)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <footer className="mt-3 border-t border-kanso-border pt-3">
        <div className="flex items-center justify-between rounded-lg border border-kanso-border/70 bg-kanso-base/70 px-2.5 py-2 text-[11px] text-kanso-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-kanso-forest-soft" />
            Rust Core
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] text-kanso-subtle">
            <Cpu className="h-3 w-3" />
            {health ? `${health.cpuCores} hilos` : "..."}
          </span>
        </div>
      </footer>
    </aside>
  );
}
