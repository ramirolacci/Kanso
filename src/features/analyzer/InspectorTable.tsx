import { useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  File,
  Folder,
  FolderOpen,
  Trash2,
} from "lucide-react";
import { formatBytes, formatNumber, getCategoryStyle } from "../../lib/format";
import { tauriApi } from "../../lib/tauri";
import type { ScanNode } from "../../types/kanso";

interface InspectorTableProps {
  currentNode: ScanNode;
  onZoomInto: (node: ScanNode) => void;
  onTrashed: (path: string) => void;
}

export function InspectorTable({
  currentNode,
  onZoomInto,
  onTrashed,
}: InspectorTableProps) {
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [confirmPath, setConfirmPath] = useState<string | null>(null);
  const [trashingPath, setTrashingPath] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCopy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath((p) => (p === path ? null : p)), 1500);
    } catch {
      // Clipboard API denied
    }
  };

  const handleReveal = async (path: string) => {
    setActionError(null);
    try {
      await tauriApi.revealInExplorer(path);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTrash = async (path: string) => {
    setActionError(null);
    setTrashingPath(path);
    try {
      await tauriApi.moveToTrash(path);
      setConfirmPath(null);
      onTrashed(path);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setTrashingPath(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-kanso-subtle">
          Elementos más pesados ({currentNode.children.length})
        </h3>
        {actionError && (
          <span className="text-xs text-rose-400">{actionError}</span>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-kanso-border bg-kanso-surface">
        <div className="divide-y divide-kanso-border/60">
          {currentNode.children.map((item, idx) => {
            const share =
              currentNode.size > 0 ? (item.size / currentNode.size) * 100 : 0;
            const style = getCategoryStyle(item.category);
            const isGrouped = item.category === "grouped";
            const isConfirming = confirmPath === item.path;
            const isTrashing = trashingPath === item.path;

            return (
              <div
                key={`${item.path}-${item.name}-${idx}`}
                className="group flex items-center justify-between gap-4 px-4 py-2.5 transition-colors hover:bg-kanso-elevated/70"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`}
                  />
                  {item.isDir ? (
                    <button
                      type="button"
                      onClick={() => onZoomInto(item)}
                      className="flex min-w-0 items-center gap-2 text-left text-sm font-medium text-kanso-ink hover:text-kanso-gold"
                    >
                      <Folder className="h-4 w-4 shrink-0 text-kanso-forest-soft" />
                      <span className="truncate">{item.name}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-kanso-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-kanso-gold" />
                    </button>
                  ) : (
                    <div className="flex min-w-0 items-center gap-2 text-sm text-kanso-muted">
                      <File className="h-4 w-4 shrink-0 text-kanso-subtle" />
                      <span className="truncate">{item.name}</span>
                    </div>
                  )}
                </div>

                <div className="hidden w-32 items-center gap-2 md:flex">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-kanso-base">
                    <div
                      className={`h-full rounded-full ${style.dot}`}
                      style={{ width: `${Math.min(100, Math.max(2, share))}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-[11px] tabular-nums text-kanso-subtle">
                    {share.toFixed(0)}%
                  </span>
                </div>

                <div className="w-24 text-right font-mono text-xs font-medium tabular-nums text-kanso-ink">
                  {formatBytes(item.size)}
                </div>

                <div className="hidden w-20 text-right font-mono text-[11px] tabular-nums text-kanso-subtle lg:block">
                  {item.isDir ? `${formatNumber(item.fileCount)} arch.` : "—"}
                </div>

                <div className="flex w-28 items-center justify-end gap-1">
                  {!isGrouped &&
                    (isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isTrashing}
                          onClick={() => void handleTrash(item.path)}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          {isTrashing ? "..." : "Papelera"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPath(null)}
                          className="rounded-md border border-kanso-border px-1.5 py-1 text-[11px] text-kanso-muted hover:text-kanso-ink"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReveal(item.path)}
                          title="Mostrar en el Explorador"
                          className="rounded-lg p-1.5 text-kanso-subtle opacity-75 transition-colors hover:bg-kanso-elevated hover:text-kanso-gold group-hover:opacity-100"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.path)}
                          title="Copiar ruta"
                          className="rounded-lg p-1.5 text-kanso-subtle opacity-75 transition-colors hover:bg-kanso-elevated hover:text-kanso-gold group-hover:opacity-100"
                        >
                          {copiedPath === item.path ? (
                            <Check className="h-3.5 w-3.5 text-kanso-forest-soft" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPath(item.path)}
                          title="Enviar a la Papelera"
                          className="rounded-lg p-1.5 text-kanso-subtle opacity-75 transition-colors hover:bg-rose-950/60 hover:text-rose-400 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
