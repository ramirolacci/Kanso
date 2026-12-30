import { create } from "zustand";
import { tauriApi } from "../lib/tauri";
import type { ScanNode, ScanProgress, ScanResult } from "../types/kanso";

interface ScanState {
  isScanning: boolean;
  scanningTarget: string | null;
  progress: ScanProgress | null;
  result: ScanResult | null;
  error: string | null;
  pathStack: string[];
  hoveredNode: ScanNode | null;
  startScan: (path: string) => Promise<void>;
  cancelScan: () => Promise<void>;
  zoomInto: (node: ScanNode) => void;
  jumpToIndex: (index: number) => void;
  goUp: () => void;
  setHoveredNode: (node: ScanNode | null) => void;
  removeNodeByPath: (targetPath: string) => void;
  clearResult: () => void;
}

function pruneNode(node: ScanNode, targetPath: string): {
  updated: ScanNode;
  removedBytes: number;
  removedFiles: number;
} {
  let removedBytes = 0;
  let removedFiles = 0;
  const nextChildren: ScanNode[] = [];

  for (const child of node.children) {
    if (child.path === targetPath && child.category !== "grouped") {
      removedBytes += child.size;
      removedFiles += child.fileCount;
      continue;
    }

    if (child.isDir && targetPath.startsWith(child.path)) {
      const sub = pruneNode(child, targetPath);
      removedBytes += sub.removedBytes;
      removedFiles += sub.removedFiles;
      nextChildren.push(sub.updated);
    } else {
      nextChildren.push(child);
    }
  }

  return {
    updated: {
      ...node,
      size: Math.max(0, node.size - removedBytes),
      fileCount: Math.max(0, node.fileCount - removedFiles),
      children: nextChildren,
    },
    removedBytes,
    removedFiles,
  };
}

export function resolveCurrentNode(
  root: ScanNode | null,
  pathStack: string[],
): ScanNode | null {
  if (!root) return null;
  let current = root;
  for (let i = 1; i < pathStack.length; i++) {
    const targetPath = pathStack[i];
    const next = current.children.find((c) => c.path === targetPath);
    if (!next) break;
    current = next;
  }
  return current;
}

export const useScanStore = create<ScanState>((set, get) => ({
  isScanning: false,
  scanningTarget: null,
  progress: null,
  result: null,
  error: null,
  pathStack: [],
  hoveredNode: null,

  startScan: async (path) => {
    set({
      isScanning: true,
      scanningTarget: path,
      progress: {
        scannedFiles: 0,
        scannedDirs: 0,
        totalBytes: 0,
        currentPath: path,
        elapsedMs: 0,
      },
      error: null,
      hoveredNode: null,
    });

    try {
      const result = await tauriApi.startScan(path, (progress) => {
        set({ progress });
      });

      set({
        isScanning: false,
        scanningTarget: null,
        result,
        pathStack: [result.root.path],
        hoveredNode: null,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const isCancelled = message.toLowerCase().includes("cancelled");
      set({
        isScanning: false,
        scanningTarget: null,
        error: isCancelled ? null : message,
      });
    }
  },

  cancelScan: async () => {
    try {
      await tauriApi.cancelScan();
    } catch {
      // Ignore if scan already finished
    }
  },

  zoomInto: (node) => {
    if (!node.isDir) return;
    const { pathStack } = get();
    if (node.children.length === 0) {
      // Deeper than MAX_TREE_DEPTH: re-scan starting at this folder!
      void get().startScan(node.path);
      return;
    }
    set({
      pathStack: [...pathStack, node.path],
      hoveredNode: null,
    });
  },

  jumpToIndex: (index) => {
    const { pathStack } = get();
    if (index < 0 || index >= pathStack.length) return;
    set({
      pathStack: pathStack.slice(0, index + 1),
      hoveredNode: null,
    });
  },

  goUp: () => {
    const { pathStack } = get();
    if (pathStack.length <= 1) return;
    set({
      pathStack: pathStack.slice(0, -1),
      hoveredNode: null,
    });
  },

  setHoveredNode: (node) => set({ hoveredNode: node }),

  removeNodeByPath: (targetPath) => {
    const { result } = get();
    if (!result) return;

    const { updated, removedBytes, removedFiles } = pruneNode(
      result.root,
      targetPath,
    );

    set({
      result: {
        ...result,
        root: updated,
        totalBytes: Math.max(0, result.totalBytes - removedBytes),
        totalFiles: Math.max(0, result.totalFiles - removedFiles),
      },
      hoveredNode: null,
    });
  },

  clearResult: () =>
    set({
      result: null,
      progress: null,
      pathStack: [],
      hoveredNode: null,
      error: null,
    }),
}));
