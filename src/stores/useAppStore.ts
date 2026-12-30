import { create } from "zustand";
import { tauriApi } from "../lib/tauri";
import type { DriveInfo, NavSection, SystemHealth } from "../types/kanso";

interface AppState {
  activeSection: NavSection;
  health: SystemHealth | null;
  drives: DriveInfo[];
  selectedDrive: string | null;
  isLoadingDrives: boolean;
  error: string | null;
  setActiveSection: (section: NavSection) => void;
  setSelectedDrive: (mountPoint: string) => void;
  loadInitialData: () => Promise<void>;
  refreshDrives: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  activeSection: "analyzer",
  health: null,
  drives: [],
  selectedDrive: null,
  isLoadingDrives: false,
  error: null,

  setActiveSection: (section) => set({ activeSection: section }),

  setSelectedDrive: (mountPoint) => set({ selectedDrive: mountPoint }),

  loadInitialData: async () => {
    set({ isLoadingDrives: true, error: null });
    try {
      const [health, drives] = await Promise.all([
        tauriApi.healthCheck(),
        tauriApi.listDrives(),
      ]);

      const currentSelected = get().selectedDrive;
      const validSelection = drives.some((d) => d.mountPoint === currentSelected)
        ? currentSelected
        : (drives[0]?.mountPoint ?? null);

      set({
        health,
        drives,
        selectedDrive: validSelection,
        isLoadingDrives: false,
      });
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : String(err),
        isLoadingDrives: false,
      });
    }
  },

  refreshDrives: async () => {
    set({ isLoadingDrives: true, error: null });
    try {
      const drives = await tauriApi.listDrives();
      const currentSelected = get().selectedDrive;
      const validSelection = drives.some((d) => d.mountPoint === currentSelected)
        ? currentSelected
        : (drives[0]?.mountPoint ?? null);

      set({
        drives,
        selectedDrive: validSelection,
        isLoadingDrives: false,
      });
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : String(err),
        isLoadingDrives: false,
      });
    }
  },
}));
