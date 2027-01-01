import { create } from "zustand";
import { tauriApi } from "../lib/tauri";
import type {
  CleanProgress,
  CleanScanResult,
  TrashBatchResult,
} from "../types/kanso";

function normalizeDriveKey(path: string): string {
  return path.trim().toUpperCase();
}

interface CleanerState {
  minAgeDays: number;
  activeCategory: string;
  isScanning: boolean;
  scanningDrive: string | null;
  progress: CleanProgress | null;
  resultsByDrive: Record<string, CleanScanResult>;
  selectedPaths: string[];
  isTrashing: boolean;
  lastBatch: TrashBatchResult | null;
  error: string | null;
  setMinAgeDays: (days: number) => void;
  setActiveCategory: (category: string) => void;
  runScan: (path: string) => Promise<void>;
  cancelScan: () => Promise<void>;
  setResultForDrive: (drivePath: string, result: CleanScanResult) => void;
  togglePath: (path: string) => void;
  selectPaths: (paths: string[]) => void;
  clearSelection: () => void;
  trashSelected: (drivePath: string) => Promise<TrashBatchResult | null>;
}

export const useCleanerStore = create<CleanerState>((set, get) => ({
  minAgeDays: 30,
  activeCategory: "all",
  isScanning: false,
  scanningDrive: null,
  progress: null,
  resultsByDrive: {},
  selectedPaths: [],
  isTrashing: false,
  lastBatch: null,
  error: null,

  setMinAgeDays: (days) => set({ minAgeDays: days }),
  setActiveCategory: (category) => set({ activeCategory: category }),

  runScan: async (path) => {
    const { minAgeDays } = get();
    const key = normalizeDriveKey(path);
    set({
      isScanning: true,
      scanningDrive: key,
      progress: {
        scannedDirs: 0,
        foundItems: 0,
        foundBytes: 0,
        currentPath: path,
        elapsedMs: 0,
      },
      selectedPaths: [],
      lastBatch: null,
      error: null,
      activeCategory: "all",
    });

    try {
      const result = await tauriApi.scanCleaner(path, minAgeDays, (progress) => {
        set({ progress });
      });
      const nextMap = { ...get().resultsByDrive, [key]: result };
      set({
        isScanning: false,
        scanningDrive: null,
        progress: null,
        resultsByDrive: nextMap,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const isCancelled = message.toLowerCase().includes("cancelled");
      set({
        isScanning: false,
        scanningDrive: null,
        progress: null,
        error: isCancelled ? null : message,
      });
    }
  },

  cancelScan: async () => {
    try {
      await tauriApi.cancelCleaner();
    } catch {
      // Ignore if already finished
    }
  },

  setResultForDrive: (drivePath, result) => {
    const key = normalizeDriveKey(drivePath);
    set({
      resultsByDrive: { ...get().resultsByDrive, [key]: result },
      selectedPaths: [],
      activeCategory: "all",
      lastBatch: null,
      error: null,
    });
  },

  togglePath: (path) => {
    const { selectedPaths } = get();
    const exists = selectedPaths.includes(path);
    set({
      selectedPaths: exists
        ? selectedPaths.filter((p) => p !== path)
        : [...selectedPaths, path],
    });
  },

  selectPaths: (paths) => set({ selectedPaths: paths }),
  clearSelection: () => set({ selectedPaths: [] }),

  trashSelected: async (drivePath) => {
    const { selectedPaths, resultsByDrive } = get();
    const key = normalizeDriveKey(drivePath);
    const result = resultsByDrive[key];
    if (selectedPaths.length === 0 || !result) return null;

    set({ isTrashing: true, error: null });
    try {
      const batch = await tauriApi.trashFiles(selectedPaths);
      const trashedSet = new Set(batch.trashedPaths);

      const remainingItems = result.items.filter(
        (item) => !trashedSet.has(item.path),
      );

      const updatedCategories = result.categories.map((cat) => {
        const catItems = remainingItems.filter((i) => i.category === cat.id);
        return {
          ...cat,
          itemCount: catItems.length,
          totalBytes: catItems.reduce((acc, i) => acc + i.size, 0),
        };
      });

      const totalReclaimableBytes = remainingItems.reduce(
        (acc, i) => acc + i.size,
        0,
      );

      const nextResult: CleanScanResult = {
        ...result,
        items: remainingItems,
        categories: updatedCategories,
        totalReclaimableBytes,
      };
      const nextMap = { ...resultsByDrive, [key]: nextResult };

      set({
        isTrashing: false,
        lastBatch: batch,
        selectedPaths: [],
        resultsByDrive: nextMap,
      });

      return batch;
    } catch (err: unknown) {
      set({
        isTrashing: false,
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  },
}));
