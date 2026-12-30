const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

  const k = 1024;
  const dm = Math.max(0, decimals);
  const i = Math.min(
    UNITS.length - 1,
    Math.floor(Math.log(bytes) / Math.log(k)),
  );
  const value = bytes / Math.pow(k, i);
  const unit = UNITS[i] ?? "B";

  return `${value.toFixed(i === 0 ? 0 : dm)} ${unit}`;
}

export function getUsageAccent(percent: number): {
  bar: string;
  text: string;
  badge: string;
  label: string;
} {
  if (percent >= 90) {
    return {
      bar: "bg-rose-500",
      text: "text-rose-400",
      badge: "border-rose-500/25 bg-rose-500/10 text-rose-300",
      label: "Crítico",
    };
  }
  if (percent >= 75) {
    return {
      bar: "bg-amber-400",
      text: "text-amber-300",
      badge: "border-amber-500/25 bg-amber-500/10 text-amber-300",
      label: "Alto",
    };
  }
  return {
    bar: "bg-zinc-100",
    text: "text-zinc-200",
    badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    label: "Saludable",
  };
}
