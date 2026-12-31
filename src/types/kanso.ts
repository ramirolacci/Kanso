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

export interface QuickFolder {
  id: string;
  label: string;
  path: string;
}

export type FileCategory =
  | "folder"
  | "video"
  | "image"
  | "audio"
  | "archive"
  | "code"
  | "document"
  | "executable"
  | "grouped"
  | "other";

export interface ScanNode {
  name: string;
  path: string;
  size: number;
  isDir: boolean;
  fileCount: number;
  category: FileCategory | string;
  children: ScanNode[];
}

export interface ScanProgress {
  scannedFiles: number;
  scannedDirs: number;
  totalBytes: number;
  currentPath: string;
  elapsedMs: number;
}

export interface ScanResult {
  root: ScanNode;
  totalFiles: number;
  totalDirs: number;
  totalBytes: number;
  skippedEntries: number;
  durationMs: number;
}

export interface DuplicateFile {
  path: string;
  name: string;
  parentDir: string;
  size: number;
  modifiedMs: number;
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  wastedBytes: number;
  files: DuplicateFile[];
}

export interface DedupProgress {
  stage: "scanning" | "partial_hash" | "full_hash" | "done" | string;
  stageLabel: string;
  processed: number;
  total: number;
  currentPath: string;
  elapsedMs: number;
}

export interface DedupResult {
  groups: DuplicateGroup[];
  totalGroups: number;
  totalDuplicateFiles: number;
  totalWastedBytes: number;
  scannedFiles: number;
  skippedEntries: number;
  durationMs: number;
}

export interface TrashBatchResult {
  trashedPaths: string[];
  freedBytes: number;
  failed: string[];
}

export interface CleanItem {
  id: string;
  category: "dev_cache" | "old_installers" | "empty_dirs" | string;
  name: string;
  path: string;
  parentLabel: string;
  size: number;
  ageDays: number;
  isDir: boolean;
}

export interface CleanCategorySummary {
  id: string;
  title: string;
  description: string;
  totalBytes: number;
  itemCount: number;
}

export interface CleanProgress {
  scannedDirs: number;
  foundItems: number;
  foundBytes: number;
  currentPath: string;
  elapsedMs: number;
}

export interface CleanScanResult {
  categories: CleanCategorySummary[];
  items: CleanItem[];
  totalReclaimableBytes: number;
  durationMs: number;
}
