import type { ReactNode } from "react";
import styles from "./adminUi.module.css";

export function AdminEmptyState({
  title,
  message,
  hint,
  action,
}: {
  title: string;
  message: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <section className={styles.empty} role="status">
      <h2>{title}</h2>
      <p>{message}</p>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
      {action}
    </section>
  );
}

export function AdminErrorState({
  title = "Operace se nezdařila",
  message,
}: {
  title?: string;
  message: string;
}) {
  return (
    <section className={styles.error} role="alert">
      <h2>{title}</h2>
      <p>{message}</p>
    </section>
  );
}

export function AdminSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={styles.skeleton} style={{ marginBottom: 8, height: 36 }} />
      ))}
      <span className="sr-only">Načítání</span>
    </div>
  );
}

export function AdminDateRange({
  from,
  to,
  onChange,
  disabled,
}: {
  from: string;
  to: string;
  onChange: (next: { from: string; to: string }) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.dateRange}>
      <label>
        <span className="sr-only">Od</span>
        <input
          className={styles.dateInput}
          type="date"
          value={from}
          disabled={disabled}
          onChange={(event) => onChange({ from: event.target.value, to })}
        />
      </label>
      <span aria-hidden="true">–</span>
      <label>
        <span className="sr-only">Do</span>
        <input
          className={styles.dateInput}
          type="date"
          value={to}
          disabled={disabled}
          onChange={(event) => onChange({ from, to: event.target.value })}
        />
      </label>
    </div>
  );
}

export function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Potvrdit",
  cancelLabel = "Zrušit",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title">
      <div className={styles.card} style={{ maxWidth: 420, margin: "12vh auto", padding: 20 }}>
        <h2 id="admin-confirm-title">{title}</h2>
        <p className={styles.hint}>{message}</p>
        <div className={styles.rowActions} style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className={styles.pageBtn} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={styles.pageBtn} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
