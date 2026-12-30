import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";

export function Titlebar() {
  const [isMaximized, setIsMaximized] = useState(false);
  const version = useAppStore((s) => s.health?.version ?? "0.1.0");
  const selectedDrive = useAppStore((s) => s.selectedDrive);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    const syncWindowState = async () => {
      try {
        const win = getCurrentWindow();
        setIsMaximized(await win.isMaximized());
        unlisten = await win.onResized(async () => {
          setIsMaximized(await win.isMaximized());
        });
      } catch {
        // Running outside Tauri webview (e.g. plain browser preview)
      }
    };

    void syncWindowState();
    return () => {
      unlisten?.();
    };
  }, []);

  const handleMinimize = () => {
    void getCurrentWindow().minimize();
  };

  const handleToggleMaximize = () => {
    void getCurrentWindow().toggleMaximize();
  };

  const handleClose = () => {
    void getCurrentWindow().close();
  };

  return (
    <header
      data-tauri-drag-region
      className="flex h-10 shrink-0 select-none items-center justify-between border-b border-zinc-800/80 bg-zinc-950/95 pl-3.5"
    >
      <div
        data-tauri-drag-region
        className="flex items-center gap-2.5 text-xs text-zinc-400"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 text-zinc-100"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M19.5 14.5A8 8 0 1 1 14.5 4.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
        <span className="font-semibold tracking-tight text-zinc-100">Kanso</span>
        <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
          v{version}
        </span>

        {selectedDrive && (
          <>
            <span className="text-zinc-700">/</span>
            <span className="font-mono text-[11px] text-zinc-400">
              {selectedDrive}
            </span>
          </>
        )}
      </div>

      <div className="flex h-full items-center">
        <button
          type="button"
          onClick={handleMinimize}
          aria-label="Minimizar"
          className="flex h-full w-11 items-center justify-center text-zinc-400 transition-colors hover:bg-zinc-800/80 hover:text-zinc-100"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleToggleMaximize}
          aria-label={isMaximized ? "Restaurar" : "Maximizar"}
          className="flex h-full w-11 items-center justify-center text-zinc-400 transition-colors hover:bg-zinc-800/80 hover:text-zinc-100"
        >
          {isMaximized ? (
            <Copy className="h-3 w-3 rotate-90" />
          ) : (
            <Square className="h-3 w-3" />
          )}
        </button>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Cerrar"
          className="flex h-full w-11 items-center justify-center text-zinc-400 transition-colors hover:bg-rose-600 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
