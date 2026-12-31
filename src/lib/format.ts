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

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-AR").format(value);
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const totalSeconds = ms / 1000;
  if (totalSeconds < 60) return `${totalSeconds.toFixed(1)} s`;

  const wholeSeconds = Math.floor(totalSeconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m ${seconds}s`;
}

export function formatDate(ms: number): string {
  if (!ms) return "—";
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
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
      badge: "border-rose-500/30 bg-rose-500/12 text-rose-300",
      label: "Crítico",
    };
  }
  if (percent >= 75) {
    return {
      bar: "bg-kanso-gold",
      text: "text-kanso-gold",
      badge: "border-kanso-gold/30 bg-kanso-gold/12 text-kanso-gold",
      label: "Alto",
    };
  }
  return {
    bar: "bg-kanso-forest",
    text: "text-kanso-forest-soft",
    badge: "border-kanso-forest/35 bg-kanso-forest/15 text-kanso-forest-soft",
    label: "Saludable",
  };
}

export interface CategoryStyle {
  label: string;
  tileBg: string;
  tileBorder: string;
  dot: string;
}

const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  folder: {
    label: "Carpeta",
    tileBg: "bg-kanso-forest/22 hover:bg-kanso-forest/34",
    tileBorder: "border-kanso-forest/35",
    dot: "bg-kanso-forest-soft",
  },
  video: {
    label: "Video",
    tileBg: "bg-kanso-gold/18 hover:bg-kanso-gold/30",
    tileBorder: "border-kanso-gold/30",
    dot: "bg-kanso-gold",
  },
  image: {
    label: "Imagen",
    tileBg: "bg-teal-500/18 hover:bg-teal-500/30",
    tileBorder: "border-teal-400/25",
    dot: "bg-teal-400",
  },
  audio: {
    label: "Audio",
    tileBg: "bg-amber-500/18 hover:bg-amber-500/30",
    tileBorder: "border-amber-400/25",
    dot: "bg-amber-400",
  },
  archive: {
    label: "Comprimido",
    tileBg: "bg-orange-500/18 hover:bg-orange-500/30",
    tileBorder: "border-orange-400/25",
    dot: "bg-orange-400",
  },
  code: {
    label: "Código",
    tileBg: "bg-emerald-400/16 hover:bg-emerald-400/28",
    tileBorder: "border-emerald-300/25",
    dot: "bg-emerald-300",
  },
  document: {
    label: "Documento",
    tileBg: "bg-kanso-elevated hover:bg-kanso-elevated/90",
    tileBorder: "border-white/[0.1]",
    dot: "bg-kanso-muted",
  },
  executable: {
    label: "Ejecutable",
    tileBg: "bg-rose-500/16 hover:bg-rose-500/28",
    tileBorder: "border-rose-400/25",
    dot: "bg-rose-400",
  },
  grouped: {
    label: "Agrupados",
    tileBg: "bg-kanso-surface hover:bg-kanso-elevated",
    tileBorder: "border-white/[0.07]",
    dot: "bg-kanso-subtle",
  },
  other: {
    label: "Otros",
    tileBg: "bg-kanso-surface hover:bg-kanso-elevated",
    tileBorder: "border-white/[0.08]",
    dot: "bg-kanso-subtle",
  },
};

export function getCategoryStyle(category: string): CategoryStyle {
  return CATEGORY_STYLES[category] ?? CATEGORY_STYLES.other!;
}
