import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function Modal({ open, onClose, title, children, footer, initialFocusRef, size = 'sm' }) {
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);

    const previouslyFocused = document.activeElement;
    const focus = initialFocusRef?.current || dialogRef.current?.querySelector('[data-autofocus]') || dialogRef.current;
    focus?.focus?.();

    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previouslyFocused?.focus?.();
    };
  }, [open, onClose, initialFocusRef]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
  };

  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6 animate-fade-in"
      onMouseDown={(e) => { if (e.target === overlayRef.current) onClose?.(); }}
      aria-modal="true"
      role="dialog"
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`relative w-full ${widths[size]} rounded-2xl glass-strong p-6 outline-none animate-scale-in glow-toxic`}
      >
        {title && (
          <h3 className="text-base font-semibold text-toxic-300 tracking-wide uppercase text-glow mb-4">
            {title}
          </h3>
        )}
        <div className="text-sm text-emerald-100/90">{children}</div>
        {footer && <div className="mt-6 flex items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title = 'Confirm', message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm, onCancel, danger = false }) {
  const confirmRef = useRef(null);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      initialFocusRef={confirmRef}
      footer={
        <>
          <button
            onClick={onCancel}
            className="px-3 py-2 text-sm rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white transition"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            data-autofocus
            onClick={onConfirm}
            className={`px-4 py-2 text-sm rounded-lg font-medium transition shadow-lg ${
              danger
                ? 'bg-rose-600/90 hover:bg-rose-500 text-white shadow-rose-500/30'
                : 'bg-toxic-500 hover:bg-toxic-400 text-pitch-900 shadow-toxic-500/40'
            }`}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}

export function PromptDialog({ open, title = 'Enter value', label, defaultValue = '', placeholder = '', confirmLabel = 'OK', cancelLabel = 'Cancel', onSubmit, onCancel }) {
  const [val, setVal] = useState(defaultValue);
  const inputRef = useRef(null);

  useEffect(() => { if (open) setVal(defaultValue); }, [open, defaultValue]);

  function submit(e) {
    e?.preventDefault?.();
    onSubmit?.(val);
  }

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      initialFocusRef={inputRef}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 text-sm rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white transition"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={submit}
            className="px-4 py-2 text-sm rounded-lg font-medium bg-toxic-500 hover:bg-toxic-400 text-pitch-900 shadow-lg shadow-toxic-500/40 transition"
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <form onSubmit={submit}>
        {label && (
          <label className="block text-xs uppercase tracking-wider text-toxic-400 mb-1.5">
            {label}
          </label>
        )}
        <input
          ref={inputRef}
          data-autofocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder={placeholder}
          className="input-dark w-full rounded-lg px-3 py-2.5"
        />
      </form>
    </Modal>
  );
}
