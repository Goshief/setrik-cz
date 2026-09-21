"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ResolvedContentEntry } from "@/lib/content";
import {
  CMS_HOME_BLOCKS_KEY,
  DEFAULT_HOME_BLOCKS,
  type CmsHomeBlock,
  parseHomeBlocks,
} from "@/lib/cmsHomepageBlocks";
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

export function AdminCmsHomeBlocksEditor({
  entries,
}: {
  entries: ResolvedContentEntry[];
}) {
  const router = useRouter();
  const entry = entries.find((item) => item.contentKey === CMS_HOME_BLOCKS_KEY);
  const initial = useMemo(
    () => parseHomeBlocks(entry?.draftValue ?? entry?.value ?? JSON.stringify(DEFAULT_HOME_BLOCKS)).doc,
    [entry?.draftValue, entry?.value],
  );
  const [blocks, setBlocks] = useState<CmsHomeBlock[]>(() => {
    if (initial.blocks.some((block) => block.type === "sponsored")) return initial.blocks;
    return [
      ...initial.blocks,
      {
        id: "sponsored_products", type: "sponsored", enabled: false,
        order: initial.blocks.length + 1, title: "Sponzorované produkty",
        subtitle: "Placená zvýraznění aktuálních nabídek.", sponsored: true,
      },
    ];
  });
  const [preview, setPreview] = useState<"desktop" | "mobile">("desktop");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function updateBlock(index: number, patch: Partial<CmsHomeBlock>) {
    setBlocks((current) =>
      current.map((block, rowIndex) => (rowIndex === index ? { ...block, ...patch } : block)),
    );
  }

  function move(index: number, delta: number) {
    setBlocks((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      const [row] = next.splice(index, 1);
      if (!row) return current;
      next.splice(target, 0, row);
      return next.map((block, order) => ({ ...block, order: order + 1 }));
    });
  }

  async function persist(action: "draft" | "publish") {
    if (action === "publish" && !window.confirm("Zveřejnit bloky homepage?")) return;
    setBusy(true);
    setStatus(null);
    try {
      const doc = {
        version: 1 as const,
        blocks: blocks.map((block, order) => ({ ...block, order: order + 1 })),
      };
      await apiJson("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentKey: CMS_HOME_BLOCKS_KEY,
          action,
          value: JSON.stringify(doc),
          expectedUpdatedAt: entry?.updatedAt ?? null,
        }),
      });
      setStatus(action === "draft" ? "Koncept bloků uložen." : "Bloky homepage zveřejněny.");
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
          <h2>Bloky homepage</h2>
          <p>Nadpisy, texty, CTA, pořadí a zapnutí sekcí. Blok „sponsored_products“ ovládá sponzorované produkty v poli pod mapou.</p>
        </div>
        <div className={styles.segmented}>
          <button type="button" aria-pressed={preview === "desktop"} onClick={() => setPreview("desktop")}>
            Desktop
          </button>
          <button type="button" aria-pressed={preview === "mobile"} onClick={() => setPreview("mobile")}>
            Mobil
          </button>
        </div>
      </div>

      <div className={preview === "mobile" ? styles.previewMobile : styles.previewDesktop}>
        {blocks.map((block, index) => (
          <article key={block.id} className={styles.homeCard}>
            <strong>
              {block.type === "sponsored" ? "Sponzorované produkty pod mapou · zapnout / vypnout" : `${block.type} · ${block.id}`}
            </strong>
            <label className={styles.field}>
              <span>Nadpis</span>
              <input
                value={block.title ?? ""}
                onChange={(event) => updateBlock(index, { title: event.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Podnadpis / perex</span>
              <textarea
                rows={2}
                value={block.subtitle ?? block.text ?? ""}
                onChange={(event) =>
                  updateBlock(
                    index,
                    block.type === "note"
                      ? { text: event.target.value }
                      : { subtitle: event.target.value },
                  )
                }
              />
            </label>
            {block.type === "hero" || block.type === "cta" ? (
              <div className={styles.twoColumns}>
                <label className={styles.field}>
                  <span>Tlačítko</span>
                  <input
                    value={block.ctaLabel ?? ""}
                    onChange={(event) => updateBlock(index, { ctaLabel: event.target.value })}
                  />
                </label>
                <label className={styles.field}>
                  <span>Odkaz tlačítka</span>
                  <input
                    value={block.ctaHref ?? ""}
                    onChange={(event) => updateBlock(index, { ctaHref: event.target.value })}
                  />
                </label>
              </div>
            ) : null}
            <div className={styles.actions}>
              <label>
                <input
                  type="checkbox"
                  checked={block.enabled}
                  onChange={(event) => updateBlock(index, { enabled: event.target.checked })}
                />{" "}
                Zapnuto
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(block.highlighted)}
                  onChange={(event) => updateBlock(index, { highlighted: event.target.checked })}
                />{" "}
                Zvýraznit
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(block.sponsored)}
                  onChange={(event) => updateBlock(index, { sponsored: event.target.checked })}
                />{" "}
                Sponzorováno
              </label>
              <button type="button" disabled={busy} onClick={() => move(index, -1)}>
                Nahoru
              </button>
              <button type="button" disabled={busy} onClick={() => move(index, 1)}>
                Dolů
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => void persist("draft")}>
          Uložit koncept
        </button>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => void persist("publish")}>
          Publikovat bloky
        </button>
        <a href={`/admin/nahled?cesta=${encodeURIComponent("/")}`} target="_blank" rel="noreferrer">
          Náhled konceptu
        </a>
      </div>
      {status ? <p className={styles.status}>{status}</p> : null}
    </section>
  );
}
