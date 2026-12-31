import { motion } from "motion/react";
import {
  Copy,
  Eraser,
  HardDrive,
  PieChart,
  RefreshCw,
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
    subtitle: "Cachés e instaladores",
    icon: Eraser,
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
  const version = useAppStore((s) => s.health?.version ?? "1.0.0");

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
                    className="absolute inset-0 rounded-lg border border-white/[0.08] bg-white/[0.05]"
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
              Unidades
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
                  className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                    isSelected
                      ? "border-white/[0.1] bg-white/[0.05]"
                      : "border-transparent bg-kanso-base/50 hover:border-white/[0.06] hover:bg-white/[0.03]"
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

      <p className="px-2.5 pt-3 font-mono text-[10px] text-kanso-subtle/75">
        Kanso · v{version}
      </p>
    </aside>
  );
}
