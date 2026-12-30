import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { KansoLogo } from "./KansoLogo";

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
      className="flex h-10 shrink-0 select-none items-center justify-between border-b border-kanso-border bg-kanso-base pl-3.5"
    >
      <div
        data-tauri-drag-region
        className="flex items-center gap-2.5 text-xs text-kanso-muted"
      >
        <KansoLogo className="h-5 w-5 shrink-0" />
        <span className="font-semibold tracking-tight text-kanso-ink">Kanso</span>
        <span className="rounded border border-kanso-border bg-kanso-surface px-1.5 py-0.5 font-mono text-[10px] text-kanso-muted">
          v{version}
        </span>

        {selectedDrive && (
          <>
            <span className="text-kanso-border">/</span>
            <span className="font-mono text-[11px] text-kanso-forest-soft">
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
          className="flex h-full w-11 items-center justify-center text-kanso-muted transition-colors hover:bg-kanso-elevated hover:text-kanso-ink"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleToggleMaximize}
          aria-label={isMaximized ? "Restaurar" : "Maximizar"}
          className="flex h-full w-11 items-center justify-center text-kanso-muted transition-colors hover:bg-kanso-elevated hover:text-kanso-ink"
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
          aria-label="Minimizar a la bandeja"
          className="flex h-full w-11 items-center justify-center text-kanso-muted transition-colors hover:bg-rose-600 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
