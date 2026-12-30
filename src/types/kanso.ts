export type NavSection = "analyzer" | "duplicates" | "cleaner";

export interface SystemHealth {
  appName: string;
  version: string;
  osName: string;
  cpuCores: number;
  rustReady: boolean;
}

export interface DriveInfo {
  name: string;
  mountPoint: string;
  fileSystem: string;
  kind: string;
  totalBytes: number;
  availableBytes: number;
  usedBytes: number;
  usagePercent: number;
  isRemovable: boolean;
}
