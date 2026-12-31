import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { formatBytes } from "../lib/format";

interface ConfirmTrashModalProps {
  open: boolean;
  itemCount: number;
  totalBytes: number;
  itemName?: string;
  warningText?: string;
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmTrashModal({
  open,
  itemCount,
  totalBytes,
  itemName,
  warningText,
  isLoading = false,
  onCancel,
  onConfirm,
}: ConfirmTrashModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isLoading, onCancel]);

  const title = itemName
    ? `¿Enviar "${itemName}" a la Papelera?`
    : itemCount === 1
      ? "¿Enviar 1 elemento a la Papelera?"
      : `¿Enviar ${itemCount} elementos a la Papelera?`;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => !isLoading && onCancel()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl border border-white/[0.09] bg-kanso-surface p-5 shadow-2xl shadow-black/70"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/12 text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold leading-snug text-kanso-ink">
                  {title}
                </h2>
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={onCancel}
                aria-label="Cerrar"
                className="rounded-md p-1 text-kanso-subtle transition-colors hover:bg-white/[0.06] hover:text-kanso-ink disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-kanso-muted">
              {totalBytes > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-kanso-base px-3 py-2.5 ring-1 ring-white/[0.05]">
                  <span>Espacio a liberar</span>
                  <span className="font-mono text-sm font-semibold text-kanso-gold">
                    {formatBytes(totalBytes)}
                  </span>
                </div>
              )}

              {warningText && (
                <div className="flex items-start gap-2 rounded-lg border border-kanso-gold/25 bg-kanso-gold/8 px-3 py-2 text-[11px] text-kanso-gold">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{warningText}</span>
                </div>
              )}

              <p className="text-[11px] text-kanso-subtle">
                Los elementos se moverán a la Papelera de reciclaje de Windows y
                podrás restaurarlos en cualquier momento si los necesitás.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={onConfirm}
                className="btn-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isLoading ? "Moviendo..." : "Confirmar"}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={onCancel}
                className="btn-secondary"
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
