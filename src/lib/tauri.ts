import { invoke } from "@tauri-apps/api/core";
import type { DriveInfo, SystemHealth } from "../types/kanso";

export const tauriApi = {
  healthCheck: () => invoke<SystemHealth>("health_check"),
  listDrives: () => invoke<DriveInfo[]>("list_drives"),
};
