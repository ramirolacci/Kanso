import { create } from "zustand";
import { tauriApi } from "../lib/tauri";
import type {
  DedupProgress,
  DedupResult,
  DuplicateGroup,
  TrashBatchResult,
} from "../types/kanso";

interface DedupState {
  minSizeBytes: number;
  isRunning: boolean;
  targetPath: string | null;
  progress: DedupProgress | null;
  result: DedupResult | null;
  selectedPaths: string[];
  isTrashing: boolean;
  lastBatch: TrashBatchResult | null;
  error: string | null;
  setMinSizeBytes: (bytes: number) => void;
  startDedup: (path: string) => Promise<void>;
  cancelDedup: () => Promise<void>;
  togglePath: (path: string) => void;
  selectKeepOldest: () => void;
  selectKeepNewest: () => void;
  clearSelection: () => void;
  trashSelected: () => Promise<TrashBatchResult | null>;
}

const STORAGE_KEY = "kanso:dedup:last";

function loadSavedDedup(): DedupResult | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DedupResult) : null;
  } catch {
    return null;
  }
}

function saveDedup(result: DedupResult | null) {
  try {
    if (!result) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    // Cap persisted groups at 150 to keep localStorage lightweight
    const compact: DedupResult = {
      ...result,
      groups: result.groups.slice(0, 150),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors
  }
}

export const useDedupStore = create<DedupState>((set, get) => ({
  minSizeBytes: 1024 * 1024, // 1 MB default
  isRunning: false,
  targetPath: null,
  progress: null,
  result: loadSavedDedup(),
  selectedPaths: [],
  isTrashing: false,
  lastBatch: null,
  error: null,

  setMinSizeBytes: (bytes) => set({ minSizeBytes: bytes }),

  startDedup: async (path) => {
    const { minSizeBytes } = get();
    set({
      isRunning: true,
      targetPath: path,
      progress: {
        stage: "scanning",
        stageLabel: "Etapa 1/3 · Agrupando por tamaño exacto",
        processed: 0,
        total: 0,
        currentPath: path,
        elapsedMs: 0,
      },
      selectedPaths: [],
      lastBatch: null,
      error: null,
    });

    try {
      const result = await tauriApi.startDedup(path, minSizeBytes, (progress) => {
        set({ progress });
      });

      saveDedup(result);
      set({
        isRunning: false,
        result,
        selectedPaths: [],
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const isCancelled = message.toLowerCase().includes("cancelled");
      set({
        isRunning: false,
        error: isCancelled ? null : message,
      });
    }
  },

  cancelDedup: async () => {
    try {
      await tauriApi.cancelDedup();
    } catch {
      // Ignore if already finished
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

  selectKeepOldest: () => {
    const { result } = get();
    if (!result) return;
    // Files are already sorted by modifiedMs ascending (oldest first)
    const next: string[] = [];
    for (const group of result.groups) {
      for (let i = 1; i < group.files.length; i++) {
        const f = group.files[i];
        if (f) next.push(f.path);
      }
    }
    set({ selectedPaths: next });
  },

  selectKeepNewest: () => {
    const { result } = get();
    if (!result) return;
    // Files are sorted oldest first -> keep last index
    const next: string[] = [];
    for (const group of result.groups) {
      for (let i = 0; i < group.files.length - 1; i++) {
        const f = group.files[i];
        if (f) next.push(f.path);
      }
    }
    set({ selectedPaths: next });
  },

  clearSelection: () => set({ selectedPaths: [] }),

  trashSelected: async () => {
    const { selectedPaths, result } = get();
    if (selectedPaths.length === 0 || !result) return null;

    set({ isTrashing: true, error: null });
    try {
      const batch = await tauriApi.trashFiles(selectedPaths);
      const trashedSet = new Set(batch.trashedPaths);

      const updatedGroups: DuplicateGroup[] = result.groups
        .map((group) => {
          const remaining = group.files.filter((f) => !trashedSet.has(f.path));
          return {
            ...group,
            files: remaining,
            wastedBytes:
              remaining.length >= 2
                ? group.size * (remaining.length - 1)
                : 0,
          };
        })
        .filter((group) => group.files.length >= 2);

      const totalDuplicateFiles = updatedGroups.reduce(
        (acc, g) => acc + (g.files.length - 1),
        0,
      );
      const totalWastedBytes = updatedGroups.reduce(
        (acc, g) => acc + g.wastedBytes,
        0,
      );

      const nextResult: DedupResult = {
        ...result,
        groups: updatedGroups,
        totalGroups: updatedGroups.length,
        totalDuplicateFiles,
        totalWastedBytes,
      };
      saveDedup(nextResult);

      set({
        isTrashing: false,
        lastBatch: batch,
        selectedPaths: [],
        result: nextResult,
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
