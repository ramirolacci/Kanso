import { Channel, invoke } from "@tauri-apps/api/core";
import type {
  CleanProgress,
  CleanScanResult,
  DedupProgress,
  DedupResult,
  DriveInfo,
  QuickFolder,
  ScanProgress,
  ScanResult,
  SystemHealth,
  TrashBatchResult,
} from "../types/kanso";

export const tauriApi = {
  healthCheck: () => invoke<SystemHealth>("health_check"),
  openMainWindow: (section?: string) =>
    invoke<void>("open_main_window", { section: section ?? null }),
  openCleanerWithResult: (drive: string, result: CleanScanResult) =>
    invoke<void>("open_cleaner_with_result", { drive, result }),
  quitApp: () => invoke<void>("quit_app"),
  listDrives: () => invoke<DriveInfo[]>("list_drives"),
  listUserFolders: () => invoke<QuickFolder[]>("list_user_folders"),

  startScan: (path: string, onProgress: (progress: ScanProgress) => void) => {
    const channel = new Channel<ScanProgress>();
    channel.onmessage = onProgress;
    return invoke<ScanResult>("start_scan", { path, onProgress: channel });
  },

  cancelScan: () => invoke<void>("cancel_scan"),

  startDedup: (
    path: string,
    minSizeBytes: number,
    onProgress: (progress: DedupProgress) => void,
  ) => {
    const channel = new Channel<DedupProgress>();
    channel.onmessage = onProgress;
    return invoke<DedupResult>("start_dedup", {
      path,
      minSizeBytes,
      onProgress: channel,
    });
  },

  cancelDedup: () => invoke<void>("cancel_dedup"),
  scanCleaner: (
    path: string,
    minAgeDays: number,
    onProgress: (progress: CleanProgress) => void,
  ) => {
    const channel = new Channel<CleanProgress>();
    channel.onmessage = onProgress;
    return invoke<CleanScanResult>("scan_cleaner", {
      path,
      minAgeDays,
      onProgress: channel,
    });
  },
  cancelCleaner: () => invoke<void>("cancel_cleaner"),
  revealInExplorer: (path: string) =>
    invoke<void>("reveal_in_explorer", { path }),
  moveToTrash: (path: string) => invoke<void>("move_to_trash", { path }),
  trashFiles: (paths: string[]) =>
    invoke<TrashBatchResult>("trash_files", { paths }),
};
