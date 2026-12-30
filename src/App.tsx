import { useEffect, useState } from "react";
import { CheckCircle2, Cpu, HardDrive, Loader2, AlertCircle } from "lucide-react";
import { tauriApi, type SystemHealth } from "./lib/tauri";

export default function App() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tauriApi
      .healthCheck()
      .then(setHealth)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : String(err));
      });
  }, []);

  return (
    <main className="flex h-full flex-col items-center justify-center bg-zinc-950 p-8 text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-8 shadow-2xl backdrop-blur">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900">
            <HardDrive className="h-5 w-5 text-zinc-100" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-50">Kanso</h1>
            <p className="text-xs text-zinc-400">Visual Disk Analyzer & Smart Cleaner</p>
          </div>
        </div>

        {error ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-950/30 p-3.5 text-sm text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : !health ? (
          <div className="flex items-center gap-2.5 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Connecting to Rust core...</span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-950/25 px-3.5 py-2.5 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Rust ↔ React IPC conectado</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <p className="text-zinc-500">Versión</p>
                <p className="mt-1 font-mono text-zinc-200">v{health.version}</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <p className="flex items-center gap-1 text-zinc-500">
                  <Cpu className="h-3 w-3" /> Hilos disponibles
                </p>
                <p className="mt-1 font-mono text-zinc-200">{health.cpuCores} cores</p>
              </div>
              <div className="col-span-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <p className="text-zinc-500">Sistema Operativo</p>
                <p className="mt-1 font-mono text-zinc-200">{health.osName}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
