import { create } from "zustand";
import { tauriApi } from "../lib/tauri";
import type { CleanScanResult, TrashBatchResult } from "../types/kanso";

interface CleanerState {
  minAgeDays: number;
  activeCategory: string;
  isScanning: boolean;
  result: CleanScanResult | null;
  selectedPaths: string[];
  isTrashing: boolean;
  lastBatch: TrashBatchResult | null;
  error: string | null;
  setMinAgeDays: (days: number) => void;
  setActiveCategory: (category: string) => void;
  runScan: (path: string) => Promise<void>;
  togglePath: (path: string) => void;
  selectPaths: (paths: string[]) => void;
  clearSelection: () => void;
  trashSelected: () => Promise<TrashBatchResult | null>;
}

export const useCleanerStore = create<CleanerState>((set, get) => ({
  minAgeDays: 30,
  activeCategory: "all",
  isScanning: false,
  result: null,
  selectedPaths: [],
  isTrashing: false,
  lastBatch: null,
  error: null,

  setMinAgeDays: (days) => set({ minAgeDays: days }),
  setActiveCategory: (category) => set({ activeCategory: category }),

  runScan: async (path) => {
    const { minAgeDays } = get();
    set({
      isScanning: true,
      selectedPaths: [],
      lastBatch: null,
      error: null,
      activeCategory: "all",
    });

    try {
      const result = await tauriApi.scanCleaner(path, minAgeDays);
      set({
        isScanning: false,
        result,
      });
    } catch (err: unknown) {
      set({
        isScanning: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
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

  trashSelected: async () => {
    const { selectedPaths, result } = get();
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

      set({
        isTrashing: false,
        lastBatch: batch,
        selectedPaths: [],
        result: {
          ...result,
          items: remainingItems,
          categories: updatedCategories,
          totalReclaimableBytes,
        },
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
