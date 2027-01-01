import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Sidebar } from "./components/Sidebar";
import { Titlebar } from "./components/Titlebar";
import { AnalyzerView } from "./features/analyzer/AnalyzerView";
import { CleanerView } from "./features/cleaner/CleanerView";
import { DuplicatesView } from "./features/duplicates/DuplicatesView";
import { useAppStore } from "./stores/useAppStore";
import { useCleanerStore } from "./stores/useCleanerStore";
import { useScanStore } from "./stores/useScanStore";
import type { CleanScanResult, NavSection } from "./types/kanso";

export default function App() {
  const activeSection = useAppStore((s) => s.activeSection);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const error = useAppStore((s) => s.error);
  const loadInitialData = useAppStore((s) => s.loadInitialData);
  const goUp = useScanStore((s) => s.goUp);

  useEffect(() => {
    void loadInitialData();

    let unlistenNav: (() => void) | undefined;
    let unlistenCleaner: (() => void) | undefined;

    listen<string>("kanso:navigate", (event) => {
      const target = event.payload;
      if (target === "analyzer" || target === "duplicates" || target === "cleaner") {
        setActiveSection(target as NavSection);
      }
    })
      .then((fn) => {
        unlistenNav = fn;
      })
      .catch(() => {});

    listen<{ drive: string; result: CleanScanResult }>(
      "kanso:cleaner-result",
      (event) => {
        const { drive, result } = event.payload;
        useAppStore.getState().setSelectedDrive(drive);
        useCleanerStore.getState().setResultForDrive(drive, result);
        setActiveSection("cleaner");
      },
    )
      .then((fn) => {
        unlistenCleaner = fn;
      })
      .catch(() => {});

    return () => {
      unlistenNav?.();
      unlistenCleaner?.();
    };
  }, [loadInitialData, setActiveSection]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey) {
        if (e.key === "1") {
          e.preventDefault();
          setActiveSection("analyzer");
        } else if (e.key === "2") {
          e.preventDefault();
          setActiveSection("duplicates");
        } else if (e.key === "3") {
          e.preventDefault();
          setActiveSection("cleaner");
        }
      } else if (e.altKey && e.key === "ArrowUp" && activeSection === "analyzer") {
        e.preventDefault();
        goUp();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSection, goUp, setActiveSection]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-kanso-base text-kanso-ink">
      <Titlebar />

      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="min-w-0 flex-1 overflow-y-auto bg-kanso-base px-7 py-6">
          <div className="w-full">
            {error && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
                <span className="flex items-center gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() => void loadInitialData()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 px-2.5 py-1 text-xs hover:bg-rose-900/40"
                >
                  <RefreshCw className="h-3 w-3" />
                  Reintentar
                </button>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
              >
                {activeSection === "analyzer" && <AnalyzerView />}
                {activeSection === "duplicates" && <DuplicatesView />}
                {activeSection === "cleaner" && <CleanerView />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
