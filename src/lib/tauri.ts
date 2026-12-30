import { Channel, invoke } from "@tauri-apps/api/core";
import type {
  CleanScanResult,
  DedupProgress,
  DedupResult,
  DriveInfo,
  ScanProgress,
  ScanResult,
  SystemHealth,
  TrashBatchResult,
} from "../types/kanso";

export const tauriApi = {
  healthCheck: () => invoke<SystemHealth>("health_check"),
  listDrives: () => invoke<DriveInfo[]>("list_drives"),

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
  scanCleaner: (path: string, minAgeDays: number) =>
    invoke<CleanScanResult>("scan_cleaner", { path, minAgeDays }),
  revealInExplorer: (path: string) =>
    invoke<void>("reveal_in_explorer", { path }),
  moveToTrash: (path: string) => invoke<void>("move_to_trash", { path }),
  trashFiles: (paths: string[]) =>
    invoke<TrashBatchResult>("trash_files", { paths }),
};
