"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ResolvedContentEntry } from "@/lib/content";
import {
  CMS_SITE_SETTINGS_KEY,
  DEFAULT_SITE_SETTINGS,
  parseSiteSettings,
  type CmsSiteSettings,
} from "@/lib/cmsSiteSettings";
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

export function AdminCmsSettingsEditor({
  entries,
}: {
  entries: ResolvedContentEntry[];
}) {
  const router = useRouter();
  const entry = entries.find((item) => item.contentKey === CMS_SITE_SETTINGS_KEY);
  const initial = useMemo(
    () =>
      parseSiteSettings(entry?.draftValue ?? entry?.value ?? JSON.stringify(DEFAULT_SITE_SETTINGS))
        .settings,
    [entry?.draftValue, entry?.value],
  );
  const [settings, setSettings] = useState<CmsSiteSettings>(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function patch(partial: Partial<CmsSiteSettings>) {
    setSettings((current) => ({ ...current, ...partial }));
  }

  async function persist(action: "draft" | "publish") {
    if (action === "publish" && !window.confirm("Zveřejnit nastavení webu?")) return;
    setBusy(true);
    setStatus(null);
    try {
      await apiJson("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentKey: CMS_SITE_SETTINGS_KEY,
          action,
          value: JSON.stringify(settings),
          expectedUpdatedAt: entry?.updatedAt ?? null,
        }),
      });
      setStatus(action === "draft" ? "Koncept nastavení uložen." : "Nastavení zveřejněno.");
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
          <h2>Nastavení webu</h2>
          <p>Pouze hodnoty, které aplikace skutečně čte (název, popis, kontakt, právní odkaz, logo, favicon, sdílecím obrázek).</p>
        </div>
      </div>
      <div className={styles.formGrid}>
        <label className={styles.field}>
          <span>Název webu</span>
          <input value={settings.name} onChange={(event) => patch({ name: event.target.value })} />
        </label>
        <label className={styles.field}>
          <span>Popis</span>
          <textarea
            rows={3}
            value={settings.description}
            onChange={(event) => patch({ description: event.target.value })}
          />
        </label>
        <label className={styles.field}>
          <span>Kontaktní e-mail</span>
          <input
            value={settings.contactEmail}
            onChange={(event) => patch({ contactEmail: event.target.value })}
          />
        </label>
        <label className={styles.field}>
          <span>Právní odkaz</span>
          <input
            value={settings.legalHref}
            onChange={(event) => patch({ legalHref: event.target.value })}
          />
        </label>
        <label className={styles.field}>
          <span>Logo URL</span>
          <input value={settings.logoUrl} onChange={(event) => patch({ logoUrl: event.target.value })} />
        </label>
        <label className={styles.field}>
          <span>Favicon URL</span>
          <input
            value={settings.faviconUrl}
            onChange={(event) => patch({ faviconUrl: event.target.value })}
          />
        </label>
        <label className={styles.field}>
          <span>Výchozí obrázek pro sdílení</span>
          <input
            value={settings.defaultShareImageUrl}
            onChange={(event) => patch({ defaultShareImageUrl: event.target.value })}
          />
        </label>
      </div>
      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => void persist("draft")}>
          Uložit koncept
        </button>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => void persist("publish")}>
          Publikovat
        </button>
      </div>
      {status ? <p className={styles.status}>{status}</p> : null}
    </section>
  );
}
