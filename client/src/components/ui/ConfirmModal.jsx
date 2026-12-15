import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function ConfirmModal({
  isOpen,
  open,
  title = 'Confirm Action',
  message,
  description,
  confirmLabel,
  confirmText = 'Delete',
  cancelLabel,
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  onClose,
  isLoading = false,
  loading = false,
  variant = 'danger',
}) {
  const visible = Boolean(isOpen ?? open);
  const handleClose = onCancel || onClose;
  const busy = Boolean(isLoading || loading);
  const bodyText = message || description;
  const confirmBtnText = confirmLabel || confirmText;
  const cancelBtnText = cancelLabel || cancelText;

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) {
        handleClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, busy, handleClose]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="fixed inset-0 backdrop-blur-md transition-opacity"
        style={{ backgroundColor: 'var(--glass-backdrop)' }}
        onClick={() => !busy && handleClose?.()}
      />

      <div className="glass-modal animate-modal-in relative z-10 w-full max-w-md rounded-3xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${
                variant === 'danger'
                  ? 'bg-rose-500/15 text-rose-600 ring-rose-500/25 dark:text-rose-400'
                  : 'bg-indigo-500/15 text-indigo-600 ring-indigo-500/25 dark:text-indigo-400'
              }`}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="confirm-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                {title}
              </h3>
              {bodyText && (
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {bodyText}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => !busy && handleClose?.()}
            disabled={busy}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => handleClose?.()}
            disabled={busy}
            className="glass-btn-secondary rounded-2xl px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {cancelBtnText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-2xl px-4 py-2 text-sm font-semibold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-105'
                : 'glass-btn-primary'
            }`}
          >
            {busy ? 'Please wait...' : confirmBtnText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmModal;
