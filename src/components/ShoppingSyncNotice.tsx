"use client";

import type { ShoppingSyncIssue } from "@/hooks/useShoppingList";
import styles from "./ShoppingSyncNotice.module.css";

type Props = {
  issue: ShoppingSyncIssue | null;
  pending: boolean;
  onRetry: () => void;
  onDismiss: () => void;
};

function userMessage(issue: ShoppingSyncIssue): string {
  if (
    issue.operation === "auth_user" ||
    issue.code === "SHOPPING_SYNC_AUTH_REQUIRED"
  ) {
    return "Přihlášení pro synchronizaci vypršelo. Přihlaste se znovu a akci opakujte.";
  }
  if (issue.operation === "delete") {
    return "Položku se nepodařilo odebrat ze synchronizovaného seznamu. Změna byla vrácena zpět.";
  }
  if (issue.operation === "update" || issue.operation === "merge_update") {
    return "Nové množství se nepodařilo uložit. Původní hodnota byla obnovena.";
  }
  if (issue.operation === "select" || issue.operation === "initial_sync") {
    return "Nákupní seznam se nepodařilo načíst z účtu. Zobrazuje se bezpečně uložená místní kopie.";
  }
  return "Položku se nepodařilo uložit do synchronizovaného seznamu. Změna byla vrácena zpět.";
}

export function ShoppingSyncNotice({
  issue,
  pending,
  onRetry,
  onDismiss,
}: Props) {
  if (!issue) return null;
  return (
    <aside className={styles.notice} role="alert" data-testid="shopping-sync-error">
      <p>{userMessage(issue)}</p>
      <div className={styles.actions}>
        <button type="button" onClick={onRetry} disabled={pending}>
          {pending ? "Synchronizujeme…" : "Opakovat synchronizaci"}
        </button>
        <button type="button" className={styles.dismiss} onClick={onDismiss}>
          Zavřít
        </button>
      </div>
    </aside>
  );
}
