"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MissingLeafletPhotos } from "./MissingLeafletPhotos";
import { LeafletAdmin } from "@/components/admin/LeafletAdmin";
import { AdminP0Desk } from "@/components/admin/AdminP0Desk";
import { AdminCommandCenter } from "@/components/admin/AdminCommandCenter";
import { AdminMarketingPanel } from "@/components/admin/AdminMarketingPanel";
import { AdminSeoLibrary } from "@/components/admin/AdminSeoLibrary";
import { PUBLIC_RETAIL_CATEGORIES } from "@/domain/offers/publicRetailTaxonomy";
import { useRouter, useSearchParams } from "next/navigation";
import type { ResolvedContentEntry, ContentAuditEntry } from "@/lib/content";
import type { AdminEditorData, AdminEditorOfferItem } from "@/lib/loadAdminEditorData";
import type { AdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminProductEditor } from "@/components/admin/AdminProductEditor";
import { AdminImagesClient } from "@/components/admin/AdminImagesClient";
import { AdminCmsNavEditor } from "@/components/admin/AdminCmsNavEditor";
import { AdminCmsHomeBlocksEditor } from "@/components/admin/AdminCmsHomeBlocksEditor";
import { AdminCmsSettingsEditor } from "@/components/admin/AdminCmsSettingsEditor";
import styles from "./AdminCmsPanel.module.css";
import {
  CMS_HOMEPAGE_OFFER_ORDER_KEY,
  CMS_HOMEPAGE_OFFER_ORDER_LIMIT,
} from "@/lib/cmsHomepageOfferOrder";

type TabId =
  | "dashboard"
  | "homepage"
  | "offers"
  | "products"
  | "content"
  | "navigation"
  | "media"
  | "seo"
  | "taxonomy"
  | "marketing"
  | "users"
  | "premium"
  | "beans"
  | "assistant"
  | "analytics"
  | "imports"
  | "reports"
  | "stores"
  | "settings"
  | "history"
  | "leaflets";

type Props = {
  adminEmail: string;
  initialContentEntries: ResolvedContentEntry[];
  contentUnavailable?: boolean;
  contentLoadError?: string | null;
  editorData: AdminEditorData | null;
  editorDataDeferred?: boolean;
  dashboard: AdminCmsDashboard;
};

const TABS: { id: TabId; label: string; short: string; query: string }[] = [
  { id: "dashboard", label: "Přehled", short: "Přehled", query: "prehled" },
  { id: "offers", label: "Nabídky", short: "Nabídky", query: "nabidky" },
  { id: "products", label: "Produkty", short: "Produkty", query: "produkty" },
  { id: "leaflets", label: "Letáky", short: "Letáky", query: "letaky" },
  { id: "stores", label: "Obchody a prodejny", short: "Obchody", query: "obchody" },
  { id: "taxonomy", label: "Kategorie", short: "Kategorie", query: "kategorie" },
  { id: "content", label: "Obsah webu", short: "Obsah", query: "obsah" },
  { id: "homepage", label: "Homepage", short: "Domů", query: "homepage" },
  { id: "navigation", label: "Navigace", short: "Menu", query: "menu" },
  { id: "media", label: "Média", short: "Média", query: "media" },
  { id: "seo", label: "SEO", short: "SEO", query: "seo" },
  { id: "marketing", label: "Marketing", short: "Marketing", query: "marketing" },
  { id: "users", label: "Uživatelé", short: "Uživatelé", query: "uzivatele" },
  { id: "premium", label: "Premium a platby", short: "Premium", query: "premium" },
  { id: "beans", label: "Zrnka", short: "Zrnka", query: "zrnka" },
  { id: "assistant", label: "Asistent", short: "Asistent", query: "asistent" },
  { id: "analytics", label: "Analytika a KPI", short: "Analytika", query: "analytika" },
  { id: "imports", label: "Importy", short: "Importy", query: "importy" },
  { id: "reports", label: "Hlášení", short: "Hlášení", query: "hlaseni" },
  { id: "settings", label: "Nastavení", short: "Nastavení", query: "nastaveni" },
  { id: "history", label: "Historie změn", short: "Historie", query: "historie" },
];

function tabFromQuery(raw: string | null): TabId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  const aliases: Record<string, TabId> = {
    prehled: "dashboard",
    dashboard: "dashboard",
    homepage: "homepage",
    domu: "homepage",
    nabidky: "offers",
    offers: "offers",
    provoz: "offers",
    produkty: "products",
    products: "products",
    obsah: "content",
    content: "content",
    stranky: "content",
    menu: "navigation",
    navigation: "navigation",
    navigace: "navigation",
    media: "media",
    mediaa: "media",
    obrazky: "media",
    seo: "seo",
    ciselniky: "taxonomy",
    kategorie: "taxonomy",
    taxonomy: "taxonomy",
    marketing: "marketing",
    uzivatele: "users",
    users: "users",
    premium: "premium",
    zrnka: "beans",
    beans: "beans",
    asistent: "assistant",
    assistant: "assistant",
    analytika: "analytics",
    analytics: "analytics",
    importy: "imports",
    imports: "imports",
    hlaseni: "reports",
    reports: "reports",
    obchody: "stores",
    stores: "stores",
    prodejny: "stores",
    nastaveni: "settings",
    settings: "settings",
    historie: "history",
    history: "history",
    letaky: "leaflets",
    leaflets: "leaflets",
  };
  return aliases[normalized] ?? null;
}

function readableKey(key: string) {
  return key
    .replace(/^home\./, "Homepage · ")
    .replace(/^prehled\./, "Přehled · ")
    .replace(/^chrome\.nav\./, "Hlavní menu · ")
    .replace(/^chrome\.footer\./, "Patička · ")
    .replace(/^route\./, "Stránka · ")
    .replaceAll("_", " ")
    .replaceAll(".", " › ");
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("cs-CZ");
}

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

function Metric({ label, value, hint }: { label: string; value: number | null; hint: string }) {
  return (
    <article className={styles.metric}>
      <span>{label}</span>
      <strong>{value == null ? "Nedostupné" : value.toLocaleString("cs-CZ")}</strong>
      <small>{hint}</small>
    </article>
  );
}

function ContentWorkspace({
  entries,
  filter,
  title,
  description,
}: {
  entries: ResolvedContentEntry[];
  filter: (entry: ResolvedContentEntry) => boolean;
  title: string;
  description: string;
}) {
  const router = useRouter();
  const available = useMemo(() => entries.filter(filter), [entries, filter]);
  const [selectedKey, setSelectedKey] = useState(available[0]?.contentKey ?? "");
  const selected = available.find((entry) => entry.contentKey === selectedKey) ?? available[0];
  const [value, setValue] = useState(selected?.value ?? "");
  const [seoTitle, setSeoTitle] = useState(selected?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(selected?.seoDescription ?? "");
  const [keywords, setKeywords] = useState(selected?.seoKeywords.join(", ") ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ContentAuditEntry[]>([]);

  function selectEntry(key: string) {
    const entry = available.find((item) => item.contentKey === key);
    setSelectedKey(key);
    setValue(entry?.value ?? "");
    setSeoTitle(entry?.seoTitle ?? "");
    setSeoDescription(entry?.seoDescription ?? "");
    setKeywords(entry?.seoKeywords.join(", ") ?? "");
    setHistory([]);
    setStatus(null);
  }

  async function save(action: "draft" | "publish" | "seo" | "rollback") {
    if (!selected) return;
    if ((action === "publish" || action === "rollback") && !window.confirm(
      action === "publish" ? "Opravdu zveřejnit tuto změnu?" : "Vrátit poslední podporovanou verzi?",
    )) return;
    setBusy(true);
    setStatus(null);
    try {
      await apiJson("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "seo"
            ? {
                contentKey: selected.contentKey,
                action,
                seoTitle,
                seoDescription,
                seoKeywords: keywords,
                expectedUpdatedAt: selected.updatedAt ?? null,
              }
            : {
                contentKey: selected.contentKey,
                action,
                value,
                expectedUpdatedAt: selected.updatedAt ?? null,
              },
        ),
      });
      setStatus(
        action === "draft"
          ? "Koncept byl uložen."
          : action === "publish"
            ? "Změna byla zveřejněna."
            : action === "seo"
              ? "SEO nastavení bylo uloženo."
              : "Byla obnovena předchozí verze.",
      );
      router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Operace se nezdařila.");
    } finally {
      setBusy(false);
    }
  }

  async function loadHistory() {
    if (!selected) return;
    setBusy(true);
    try {
      setHistory(
        await apiJson<ContentAuditEntry[]>(
          `/api/admin/content?contentKey=${encodeURIComponent(selected.contentKey)}&mode=history`,
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (!selected) return <div className={styles.empty}>Pro tuto oblast nejsou dostupná data.</div>;

  return (
    <section className={styles.workspace}>
      <div className={styles.sectionHeading}>
        <div><h2>{title}</h2><p>{description}</p></div>
        <span className={styles.state}>{selected.draftValue ? "Rozpracováno" : "Publikováno / výchozí"}</span>
      </div>
      <div className={styles.twoColumns}>
        <label className={styles.field}>
          <span>Upravovaná položka</span>
          <select value={selected.contentKey} onChange={(event) => selectEntry(event.target.value)}>
            {available.map((entry) => (
              <option key={entry.contentKey} value={entry.contentKey}>{readableKey(entry.contentKey)}</option>
            ))}
          </select>
        </label>
        <div className={styles.metaLine}>
          Poslední úprava: {formatDate(selected.updatedAt)}<br />Zveřejněno: {formatDate(selected.publishedAt)}
        </div>
      </div>
      <label className={styles.field}>
        <span>Text</span>
        <textarea rows={6} value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <div className={styles.actions}>
        <button disabled={busy} onClick={() => void save("draft")}>Uložit koncept</button>
        <button className={styles.primary} disabled={busy} onClick={() => void save("publish")}>Publikovat</button>
        <button disabled={busy} onClick={() => void loadHistory()}>Zobrazit historii</button>
        <button className={styles.dangerGhost} disabled={busy} onClick={() => void save("rollback")}>Vrátit změnu</button>
        <a href={`/admin/nahled?cesta=${encodeURIComponent("/")}&preview=1`} target="_blank" rel="noreferrer">
          Náhled konceptu
        </a>
      </div>
      <details className={styles.details} open={title === "SEO"}>
        <summary>SEO a vyhledávání</summary>
        <div className={styles.formGrid}>
          <label className={styles.field}><span>SEO title</span><input value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} /></label>
          <label className={styles.field}><span>Meta description</span><textarea rows={3} value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} /></label>
          <label className={styles.field}><span>Klíčová slova</span><input value={keywords} onChange={(event) => setKeywords(event.target.value)} /></label>
          <div className={styles.serpPreview}><small>Náhled ve vyhledávači</small><strong>{seoTitle || value.slice(0, 60)}</strong><p>{seoDescription || "Doplňte popis stránky."}</p></div>
        </div>
        <button disabled={busy} onClick={() => void save("seo")}>Uložit SEO</button>
      </details>
      {status ? <p className={styles.status} role="status">{status}</p> : null}
      {history.length ? (
        <div className={styles.historyList}>
          {history.slice(0, 10).map((item) => (
            <article key={item.id}><strong>{item.action}</strong><span>{item.actor_email ?? "Systém"} · {formatDate(item.created_at)}</span><p>{item.previous_value ?? "—"} → {item.next_value ?? "—"}</p></article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function HomepageCardImage({ item }: { item: AdminEditorOfferItem }) {
  const [failed, setFailed] = useState(false);
  if (!item.imageUrl || failed) return <div className={styles.imagePlaceholder}>Bez obrázku</div>;
  return (
    // Admin may preview an unapproved candidate; the public image trust policy remains unchanged.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.imageUrl} alt={`Náhled: ${item.title}`} onError={() => setFailed(true)} />
  );
}

function normalizeAdminSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function HomepageOrderBuilder({
  initialItems,
  catalog,
  initialUpdatedAt,
  initialHasDraft,
}: {
  initialItems: AdminEditorOfferItem[];
  catalog: AdminEditorOfferItem[];
  initialUpdatedAt: string | null;
  initialHasDraft: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems.slice(0, CMS_HOMEPAGE_OFFER_ORDER_LIMIT));
  const [dragged, setDragged] = useState<number | null>(null);
  const [preview, setPreview] = useState<"desktop" | "mobile">("desktop");
  const [query, setQuery] = useState("");
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [hasDraft, setHasDraft] = useState(initialHasDraft);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const suggestions = useMemo(() => {
    const needle = normalizeAdminSearch(query);
    if (!needle) return [];
    const selected = new Set(items.map((item) => item.offerId));
    return catalog
      .filter((item) => !selected.has(item.offerId))
      .filter((item) => normalizeAdminSearch(
        [item.title, item.store, item.category, item.subcategory, item.price]
          .filter((value) => value != null && value !== "")
          .join(" "),
      ).includes(needle))
      .slice(0, 8);
  }, [catalog, items, query]);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= items.length) return;
    setItems((current) => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      if (item) next.splice(to, 0, item);
      return next;
    });
    setDragged(null);
  }

  function add(item: AdminEditorOfferItem) {
    if (items.length >= CMS_HOMEPAGE_OFFER_ORDER_LIMIT) {
      setStatus(`Nejprve odeberte jednu kartu; limit je ${CMS_HOMEPAGE_OFFER_ORDER_LIMIT}.`);
      return;
    }
    setItems((current) => [...current, item]);
    setQuery("");
    setStatus(null);
  }

  async function persist(action: "draft" | "publish") {
    if (action === "publish" && !window.confirm("Zveřejnit toto pořadí homepage?")) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await apiJson<{ ok: true; updatedAt: string }>("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentKey: CMS_HOMEPAGE_OFFER_ORDER_KEY,
          action,
          value: JSON.stringify({ version: 1, offerIds: items.map((item) => item.offerId) }),
          expectedUpdatedAt: updatedAt,
        }),
      });
      setUpdatedAt(result.updatedAt);
      setHasDraft(action === "draft");
      setStatus(action === "draft" ? "Koncept pořadí byl uložen." : "Homepage byla zveřejněna v tomto pořadí.");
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
        <div><h2>Pořadí nabídek na homepage</h2><p>Přetáhněte karty nebo použijte šipky. Po publikaci zůstane toto pořadí na prvních pozicích.</p></div>
        <div className={styles.segmented}>
          <button type="button" onClick={() => setPreview("desktop")} aria-pressed={preview === "desktop"}>Desktop</button>
          <button type="button" onClick={() => setPreview("mobile")} aria-pressed={preview === "mobile"}>Mobil</button>
        </div>
      </div>
      <div className={styles.homepageSearch}>
        <label className={styles.field}>
          <span>Vyhledat a přidat nabídku</span>
          <input type="search" role="combobox" aria-expanded={suggestions.length > 0} aria-controls="homepage-offer-suggestions" placeholder="Produkt, obchod nebo kategorie…" value={query} onChange={(event) => setQuery(event.target.value)} disabled={busy} />
        </label>
        {suggestions.length > 0 ? (
          <div id="homepage-offer-suggestions" className={styles.suggestions} role="listbox">
            {suggestions.map((item) => (
              <button type="button" role="option" aria-selected="false" key={item.offerId} onClick={() => add(item)}>
                <HomepageCardImage item={item} />
                <span><strong>{item.title}</strong><small>{item.store} · {item.price == null ? "Cena neuvedena" : `${item.price.toLocaleString("cs-CZ")} Kč`}</small></span>
                <b>Přidat</b>
              </button>
            ))}
          </div>
        ) : query.trim() ? <p className={styles.searchHint}>Žádná další nabídka neodpovídá hledání.</p> : null}
      </div>
      <p className={styles.builderMeta}>{items.length}/{CMS_HOMEPAGE_OFFER_ORDER_LIMIT} pozic · {hasDraft ? "Rozpracovaný koncept" : "Publikované pořadí"}</p>
      <div className={preview === "mobile" ? styles.previewMobile : styles.previewDesktop}>
        {items.map((item, index) => (
          <article key={item.offerId} className={styles.homeCard} draggable onDragStart={() => setDragged(index)} onDragEnd={() => setDragged(null)} onDragOver={(event) => event.preventDefault()} onDrop={() => dragged != null && move(dragged, index)}>
            <span className={styles.position}>{index + 1}</span>
            <span className={styles.dragHandle} title="Přetáhnout">⋮⋮</span>
            <HomepageCardImage item={item} />
            <div><strong>{item.title}</strong><small>{item.store} · {item.price == null ? "Cena neuvedena" : `${item.price.toLocaleString("cs-CZ")} Kč`}</small></div>
            <div className={styles.cardActions}>
              <button type="button" aria-label={`Posunout ${item.title} nahoru`} disabled={index === 0 || busy} onClick={() => move(index, index - 1)}>↑</button>
              <button type="button" aria-label={`Posunout ${item.title} dolů`} disabled={index === items.length - 1 || busy} onClick={() => move(index, index + 1)}>↓</button>
              <button type="button" aria-label={`Odebrat ${item.title}`} disabled={busy} onClick={() => setItems((current) => current.filter((row) => row.offerId !== item.offerId))}>Odebrat</button>
            </div>
          </article>
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" disabled={busy || items.length === 0} onClick={() => void persist("draft")}>Uložit koncept</button>
        <button type="button" className={styles.primary} disabled={busy || items.length === 0} onClick={() => void persist("publish")}>Publikovat homepage</button>
      </div>
      {status ? <p className={styles.status} role="status">{status}</p> : null}
    </section>
  );
}

function MediaWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [libraryVersion, setLibraryVersion] = useState(0);

  async function upload() {
    if (!file) return;
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    try {
      await apiJson("/api/admin/media/upload", { method: "POST", body: form });
      setStatus("Obrázek byl nahrán do používaného úložiště a přidán do knihovny.");
      setFile(null);
      setLibraryVersion((current) => current + 1);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Nahrání se nezdařilo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <section className={styles.workspace}>
        <div className={styles.sectionHeading}><div><h2>Nahrát obrázek</h2><p>JPG, PNG, WebP nebo GIF, maximálně 6 MB.</p></div></div>
        <label className={styles.dropzone} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); setFile(event.dataTransfer.files[0] ?? null); }}>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          <strong>{file ? file.name : "Přetáhněte obrázek nebo klikněte pro výběr"}</strong>
        </label>
        <button className={styles.primary} disabled={!file || busy} onClick={() => void upload()}>Nahrát obrázek</button>
        {status ? <p className={styles.status}>{status}</p> : null}
      </section>
      <AdminImagesClient key={libraryVersion} />
    </div>
  );
}

export function AdminCmsPanel({
  adminEmail,
  initialContentEntries,
  contentUnavailable = false,
  contentLoadError = null,
  editorData,
  editorDataDeferred = false,
  dashboard,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab =
    tabFromQuery(searchParams.get("sekce")) ??
    tabFromQuery(searchParams.get("section")) ??
    "dashboard";
  const [tab, setTab] = useState<TabId>(initialTab);

  useEffect(() => {
    const fromQuery =
      tabFromQuery(searchParams.get("sekce")) ??
      tabFromQuery(searchParams.get("section")) ?? "dashboard";
    // URL navigation is the external source synchronized by this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(fromQuery);
  }, [searchParams]);

  function openTab(next: TabId) {
    setTab(next);
    const query = TABS.find((item) => item.id === next)?.query ?? next;
    const params = new URLSearchParams(searchParams.toString());
    params.set("sekce", query);
    params.delete("section");
    router.push(`/admin?${params.toString()}`, { scroll: false });
  }

  const contentFilter = (entry: ResolvedContentEntry) =>
    !entry.contentKey.startsWith("admin.") &&
    !entry.contentKey.startsWith("route.admin") &&
    entry.contentKey !== "chrome.nav.items" &&
    entry.contentKey !== "chrome.footer.items" &&
    entry.contentKey !== "site.settings" &&
    entry.contentKey !== "home.blocks";
  const categories = useMemo(() => [...new Set((editorData?.realItems ?? []).map((item) => item.category).filter(Boolean))].sort(), [editorData?.realItems]);
  const stores = useMemo(() => [...new Set((editorData?.realItems ?? []).map((item) => item.store).filter(Boolean))].sort(), [editorData?.realItems]);
  const loadBlocked = contentUnavailable || dashboard.contentUnavailable;

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}><span>Š</span><div><strong>Šetřík</strong><small>Administrace</small></div></div>
        <nav aria-label="Sekce administrace">{TABS.map((item) => <button key={item.id} className={tab === item.id ? styles.navActive : styles.navItem} onClick={() => openTab(item.id)}><span>{item.short}</span><small>{item.label}</small></button>)}</nav>
        <div className={styles.account}><small>Přihlášena</small><strong>{adminEmail}</strong><Link href="/">Zobrazit web</Link></div>
      </aside>
      <main className={styles.main}>
        <header className={styles.topbar}>
          <div><p>Správa webu</p><h1>{TABS.find((item) => item.id === tab)?.label}</h1></div>
          <div className={styles.actions}>
            <span className={dashboard.databaseConnected ? styles.online : styles.offline}>
              {dashboard.databaseConnected ? "Databáze online" : "Databáze nedostupná"}
            </span>
            <span className={dashboard.storageConnected ? styles.online : styles.offline}>
              {dashboard.storageConnected == null
                ? "Úložiště: neověřeno"
                : dashboard.storageConnected
                  ? "Úložiště online"
                  : "Úložiště nedostupné"}
            </span>
          </div>
        </header>

        {editorDataDeferred && (tab === "products" || tab === "homepage" || tab === "taxonomy") ? (
          <p role="status">Načítám data editoru…</p>
        ) : null}

        {!editorData && !editorDataDeferred ? (
          <section className={styles.alert} role="status">
            <strong>Nabídky pro editor se nepodařilo načíst</strong>
            <p>Ostatní sekce administrace jsou dostupné. Pro opětovné načtení nabídek obnovte stránku.</p>
          </section>
        ) : null}

        {loadBlocked ? (
          <section className={styles.alert}>
            <strong>CMS data se nepodařilo načíst</strong>
            <p>
              {contentLoadError ||
                "Chyba načtení není prázdná konfigurace — zápisy a veřejný fallback zůstávají bezpečné."}
            </p>
          </section>
        ) : null}

        {tab === "dashboard" ? <div className={styles.stack}>
          <section className={styles.metrics}><Metric label="Zveřejněné nabídky" value={dashboard.publishedOffers} hint="Aktuálně dostupné na webu" /><Metric label="Koncepty obsahu" value={dashboard.contentDrafts} hint="Čekají na kontrolu" /><Metric label="Rozpracované položky" value={dashboard.workflowDrafts} hint="Produktový workflow" /><Metric label="Ke kontrole" value={dashboard.reviewItems} hint="Skutečné otevřené položky" /><Metric label="Média" value={dashboard.mediaAssets} hint="V knihovně obrázků" /></section>
          {dashboard.errors.length || dashboard.warnings?.length ? <section className={styles.alert}><strong>Varování dashboardu</strong>{[...dashboard.errors, ...(dashboard.warnings ?? [])].map((error) => <p key={error}>{error}</p>)}</section> : null}
          <section className={styles.workspace}><div className={styles.sectionHeading}><div><h2>Rychlé akce</h2><p>Nejčastější správa webu bez technických podstránek.</p></div></div><div className={styles.quickActions}><button onClick={() => openTab("offers")}>Upravit nabídky</button><button onClick={() => openTab("leaflets")}>Spravovat letáky</button><button onClick={() => openTab("content")}>Upravit text</button><button onClick={() => openTab("media")}>Nahrát obrázek</button><button onClick={() => openTab("reports")}>Hlášení</button><button className={styles.primary} onClick={() => openTab("homepage")}>Publikovat homepage</button></div></section>
          <MissingLeafletPhotos/>
          <AdminCommandCenter section="prehled" />
          <section className={styles.workspace}><div className={styles.sectionHeading}><div><h2>Poslední změny</h2><p>Auditované obsahové zásahy.</p></div></div>{dashboard.recentChanges.length ? <div className={styles.historyList}>{dashboard.recentChanges.map((item) => <article key={item.id}><strong>{readableKey(item.label)}</strong><span>{item.actor ?? "Systém"} · {formatDate(item.occurredAt)}</span><p>{item.action}</p></article>)}</div> : <div className={styles.empty}>Zatím nejsou dostupné žádné změny.</div>}</section>
        </div> : null}

        {tab === "homepage" ? (
          <div className={styles.stack}>
            {!loadBlocked ? <AdminCmsHomeBlocksEditor entries={initialContentEntries} /> : null}
            {editorData && !loadBlocked ? <HomepageOrderBuilder
              initialItems={editorData.homepageItems}
              catalog={editorData.realItems}
              initialUpdatedAt={editorData.homepageOrderUpdatedAt}
              initialHasDraft={editorData.homepageOrderHasDraft}
            /> : null}
            {!loadBlocked ? <ContentWorkspace
              entries={initialContentEntries}
              filter={(entry) => entry.contentKey.startsWith("home.") && entry.contentKey !== "home.blocks" && entry.contentKey !== CMS_HOMEPAGE_OFFER_ORDER_KEY}
              title="Texty homepage (legacy klíče)"
              description="Jednotlivé textové klíče; strukturované bloky jsou výše."
            /> : null}
          </div>
        ) : null}
        {tab === "offers" ? <section className={styles.workspace}><AdminP0Desk /></section> : null}
        {tab === "products" ? <div className={styles.stack}><div className={styles.blocked}><strong>Rozsah podporované správy</strong><p>Úpravy, koncepty, publikace, skrytí a přiřazení obrázků existujících nabídek jdou přes override vrstvu do stejného datového kontraktu jako veřejný web. Vytvoření nové zdrojové nabídky, duplikace, archivace a slučování duplicit nemají bezpečné CMS API a zůstávají blokované.</p></div>{editorData ? <AdminProductEditor selectedOffer={null} {...editorData} cmsMode /> : null}</div> : null}
        {tab === "content" && !loadBlocked ? <ContentWorkspace entries={initialContentEntries} filter={contentFilter} title="Stránky a textový obsah" description="Uložte koncept, zkontrolujte změnu a teprve potom ji publikujte." /> : null}
        {tab === "navigation" && !loadBlocked ? (
          <div className={styles.stack}>
            <AdminCmsNavEditor entries={initialContentEntries} />
            <ContentWorkspace
              entries={initialContentEntries}
              filter={(entry) =>
                (entry.contentKey.startsWith("chrome.nav.") || entry.contentKey.startsWith("chrome.footer.")) &&
                entry.contentKey !== "chrome.nav.items" &&
                entry.contentKey !== "chrome.footer.items"
              }
              title="Legacy texty menu / patičky"
              description="Jednotlivé popisky; struktura položek se spravuje výše."
            />
          </div>
        ) : null}
        {tab === "media" ? <MediaWorkspace /> : null}
        {tab === "seo" ? <AdminSeoLibrary /> : null}
        {tab === "seo" && !loadBlocked ? <div className={styles.stack}><ContentWorkspace entries={initialContentEntries} filter={(entry) => entry.contentKey.includes(".meta.") || Boolean(entry.seoTitle || entry.seoDescription)} title="SEO" description="Metadata veřejných stránek včetně náhledu výsledku vyhledávání." /><div className={styles.blocked}><strong>Rozšířené SEO je BLOKOVANÉ</strong><p>SEO title, description, klíčová slova a náhled jsou funkční. Canonical, index/noindex, Open Graph obrázek, změny slugů a automatická kontrola odkazů jsou součástí Promptu 5.</p></div></div> : null}
        {tab === "taxonomy" ? <section className={styles.workspace}><div className={styles.sectionHeading}><div><h2>Kategorie</h2><p>Veřejné kategorie webu a hodnoty, které teď nesou publikované nabídky.</p></div></div><div className={styles.twoColumns}><div><h3>Katalog webu</h3>{PUBLIC_RETAIL_CATEGORIES.map((item) => <p key={item.id}><strong>{item.label}</strong> · {item.subcategories.map((sub) => sub.label).join(", ")}</p>)}</div><div><h3>V nabídkách</h3><div className={styles.chips}>{categories.map((item) => <span key={item}>{item}</span>)}</div></div></div><div className={styles.sectionHeading}><div><h3>Obchody v nabídkách</h3></div></div><div className={styles.chips}>{stores.map((item) => <span key={item}>{item}</span>)}</div><div className={styles.blocked}><strong>Přejmenování a slučování kategorií je blokované</strong><p>Kategorie webu jsou dané katalogem v aplikaci. Samostatné schéma pro pořadí, slučování a značky v databázi není, proto je tady jenom čtu.</p></div></section> : null}
        {tab === "marketing" ? <section className={styles.workspace}><AdminMarketingPanel /></section> : null}
        {tab === "stores" ? <section className={styles.workspace}><AdminCommandCenter section="obchody" /></section> : null}
        {tab === "users" ? <section className={styles.workspace}><AdminCommandCenter section="uzivatele" /></section> : null}
        {tab === "premium" ? <section className={styles.workspace}><AdminCommandCenter section="premium" /></section> : null}
        {tab === "beans" ? <section className={styles.workspace}><AdminCommandCenter section="zrnka" /></section> : null}
        {tab === "assistant" ? <section className={styles.workspace}><AdminCommandCenter section="asistent" /></section> : null}
        {tab === "analytics" ? <section className={styles.workspace}><AdminCommandCenter section="analytika" /></section> : null}
        {tab === "imports" ? <section className={styles.workspace}><AdminCommandCenter section="importy" /></section> : null}
        {tab === "reports" ? <section className={styles.workspace}><AdminCommandCenter section="hlaseni" /></section> : null}
        {tab === "settings" && !loadBlocked ? <AdminCmsSettingsEditor entries={initialContentEntries} /> : null}
        {tab === "history" ? <section className={styles.workspace}><div className={styles.sectionHeading}><div><h2>Historie změn</h2><p>Kdo, co a kdy změnil. Vrácení obsahu je dostupné přímo v editoru dané položky.</p></div></div><div className={styles.historyList}>{dashboard.recentChanges.map((item) => <article key={item.id}><strong>{readableKey(item.label)}</strong><span>{item.actor ?? "Systém"} · {formatDate(item.occurredAt)}</span><p>{item.action}</p></article>)}</div></section> : null}
        {tab === "leaflets" ? <section className={styles.workspace}><LeafletAdmin /></section> : null}
      </main>
    </div>
  );
}
