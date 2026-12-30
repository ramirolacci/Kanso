import { motion } from "motion/react";
import { KansoLogo } from "./KansoLogo";

interface LoadingStageProps {
  title: string;
  subtitle?: string;
}

export function LoadingStage({ title, subtitle }: LoadingStageProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-kanso-border bg-kanso-surface/60 px-6 py-20 text-center">
      <div className="relative flex items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.35, 1], opacity: [0.35, 0, 0.35] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute h-16 w-16 rounded-2xl border border-kanso-forest/60"
        />
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <KansoLogo className="h-14 w-14 shadow-lg shadow-black/40" />
        </motion.div>
      </div>

      <p className="mt-6 text-sm font-medium text-kanso-ink">{title}</p>
      {subtitle && (
        <p className="mt-1.5 max-w-md text-xs text-kanso-muted">{subtitle}</p>
      )}

      <div className="mt-6 h-1 w-48 overflow-hidden rounded-full bg-kanso-base">
        <motion.div
          animate={{ x: ["-100%", "220%"] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          className="h-full w-1/2 rounded-full bg-gradient-to-r from-kanso-forest via-kanso-gold to-kanso-forest"
        />
      </div>
    </div>
  );
}
