"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ResolvedContentEntry } from "@/lib/content";
import {
  CMS_FOOTER_ITEMS_KEY,
  CMS_NAV_ITEMS_KEY,
  DEFAULT_FOOTER_ITEMS,
  DEFAULT_MAIN_NAV_ITEMS,
  type CmsNavItem,
  type CmsNavPlacement,
  parseCmsNavItems,
  serializeCmsNavItems,
} from "@/lib/cmsNavigation";
import styles from "./AdminCmsPanel.module.css";

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = (await response.json().catch(() => null)) as
    | (T & { error?: string; fieldErrors?: Record<string, string> })
    | null;
  if (!response.ok) {
    const detail = body?.fieldErrors
      ? Object.values(body.fieldErrors).join(" ")
      : body?.error;
    throw new Error(detail || "Operace se nezdařila.");
  }
  return body as T;
}

export function AdminCmsNavEditor({
  entries,
}: {
  entries: ResolvedContentEntry[];
}) {
  const router = useRouter();
  const [placement, setPlacement] = useState<CmsNavPlacement>("main");
  const contentKey = placement === "main" ? CMS_NAV_ITEMS_KEY : CMS_FOOTER_ITEMS_KEY;
  const entry = entries.find((item) => item.contentKey === contentKey);
  const fallback = placement === "main" ? DEFAULT_MAIN_NAV_ITEMS : DEFAULT_FOOTER_ITEMS;
  const initial = useMemo(
    () => parseCmsNavItems(entry?.draftValue ?? entry?.value, fallback).items,
    [entry?.draftValue, entry?.value, fallback],
  );
  const [items, setItems] = useState<CmsNavItem[]>(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function switchPlacement(next: CmsNavPlacement) {
    setPlacement(next);
    const key = next === "main" ? CMS_NAV_ITEMS_KEY : CMS_FOOTER_ITEMS_KEY;
    const nextEntry = entries.find((item) => item.contentKey === key);
    const nextFallback = next === "main" ? DEFAULT_MAIN_NAV_ITEMS : DEFAULT_FOOTER_ITEMS;
    setItems(parseCmsNavItems(nextEntry?.draftValue ?? nextEntry?.value, nextFallback).items);
    setStatus(null);
  }

  function updateItem(index: number, patch: Partial<CmsNavItem>) {
    setItems((current) =>
      current.map((item, rowIndex) => (rowIndex === index ? { ...item, ...patch } : item)),
    );
  }

  function move(index: number, delta: number) {
    setItems((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      const [row] = next.splice(index, 1);
      if (!row) return current;
      next.splice(target, 0, row);
      return next.map((item, order) => ({ ...item, order: order + 1, placement }));
    });
  }

  async function persist(action: "draft" | "publish") {
    if (action === "publish" && !window.confirm("Zveřejnit navigaci?")) return;
    setBusy(true);
    setStatus(null);
    try {
      const normalized = items.map((item, order) => ({
        ...item,
        order: order + 1,
        placement,
      }));
      await apiJson("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentKey,
          action,
          value: serializeCmsNavItems(normalized),
          expectedUpdatedAt: entry?.updatedAt ?? null,
        }),
      });
      setStatus(action === "draft" ? "Koncept navigace uložen." : "Navigace zveřejněna.");
      router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Uložení se nezdařilo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.workspace}>
      <div className={styles.sectionHeading}>
        <div>
          <h2>Navigace a patička</h2>
          <p>Český název, odkaz, pořadí a zapnutí. Nebezpečná schémata URL jsou blokována.</p>
        </div>
        <div className={styles.segmented}>
          <button type="button" aria-pressed={placement === "main"} onClick={() => switchPlacement("main")}>
            Hlavní menu
          </button>
          <button type="button" aria-pressed={placement === "footer"} onClick={() => switchPlacement("footer")}>
            Patička
          </button>
        </div>
      </div>

      <div className={styles.stack}>
        {items.map((item, index) => (
          <article key={`${item.id}-${index}`} className={styles.homeCard}>
            <div className={styles.formGrid}>
              <label className={styles.field}>
                <span>Název (CZ)</span>
                <input
                  value={item.label}
                  onChange={(event) => updateItem(index, { label: event.target.value })}
                />
              </label>
              <label className={styles.field}>
                <span>Odkaz (interní / https)</span>
                <input
                  value={item.href}
                  onChange={(event) => updateItem(index, { href: event.target.value })}
                />
              </label>
              <label className={styles.field}>
                <span>
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(event) => updateItem(index, { enabled: event.target.checked })}
                  />{" "}
                  Zapnuto
                </span>
              </label>
              <div className={styles.actions}>
                <button type="button" disabled={busy} onClick={() => move(index, -1)}>
                  Nahoru
                </button>
                <button type="button" disabled={busy} onClick={() => move(index, 1)}>
                  Dolů
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => void persist("draft")}>
          Uložit koncept
        </button>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => void persist("publish")}>
          Publikovat
        </button>
        <a href={`/admin/nahled?cesta=${encodeURIComponent("/")}`} target="_blank" rel="noreferrer">
          Náhled konceptu
        </a>
      </div>
      {entry?.hasDraft ? <p className={styles.status}>Existuje nepublikovaný koncept.</p> : null}
      {status ? <p className={styles.status}>{status}</p> : null}
    </section>
  );
}
