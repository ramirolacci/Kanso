import { invoke } from "@tauri-apps/api/core";

export interface SystemHealth {
  appName: string;
  version: string;
  osName: string;
  cpuCores: number;
  rustReady: boolean;
}

export const tauriApi = {
  healthCheck: () => invoke<SystemHealth>("health_check"),
};
