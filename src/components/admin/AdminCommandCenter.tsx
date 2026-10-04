"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AdminP0Desk } from "@/components/admin/AdminP0Desk";
import { LeafletAdmin } from "@/components/admin/LeafletAdmin";
import styles from "./adminCommand.module.css";

type SectionId =
  | "prehled"
  | "letaky"
  | "nabidky"
  | "obchody"
  | "obsah"
  | "seo"
  | "importy"
  | "hlaseni"
  | "uzivatele"
  | "zrnka"
  | "premium"
  | "asistent"
  | "analytika";

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "prehled", label: "Přehled" },
  { id: "letaky", label: "Letáky" },
  { id: "nabidky", label: "Nabídky" },
  { id: "obchody", label: "Obchody" },
  { id: "obsah", label: "Obsah" },
  { id: "seo", label: "SEO" },
  { id: "importy", label: "Importy" },
  { id: "hlaseni", label: "Hlášení" },
  { id: "uzivatele", label: "Uživatelé" },
  { id: "zrnka", label: "Zrnka" },
  { id: "premium", label: "Premium" },
  { id: "asistent", label: "Asistent" },
  { id: "analytika", label: "Analytika" },
];

type Branch = {
  id: number;
  retailerId: string;
  branchName: string;
  addressLine: string;
  city: string;
  phone: string;
  isActive: boolean;
};

type Payload = {
  warnings: string[];
  counts: Record<string, number>;
  issues: { id: string; label: string }[];
  imports: { id: string; createdAt: string; sourceType: string; note: string; batchNo: string | null; rawCount: number | null; quarantineCount: number | null }[];
  quarantine: { id: string; storeId: string; name: string; price: number | null; reason: string; insertedAt: string }[];
  branches: Branch[];
  admins: { id: string; label: string; createdAt: string }[];
  beans: { available: boolean; top: { account: string; totalBeans: number; streak: number }[] };
  anomalies: { id: string; storeId: string; name: string; price: number | null; severity: string; message: string }[];
  content: string[];
};

export function AdminCommandCenter({ section: forcedSection }: { section?: SectionId } = {}) {
  const [localSection, setSection] = useState<SectionId>(forcedSection ?? "prehled");
  const section = forcedSection ?? localSection;
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [accountId, setAccountId] = useState("");
  const [selected, setSelected] = useState<Branch | null>(null);

  async function load(nextQuery = query) {
    const response = await fetch(`/api/admin/centrum?q=${encodeURIComponent(nextQuery)}`, { credentials: "same-origin" });
    const payload = await response.json().catch(() => null) as (Payload & { error?: string }) | null;
    if (!response.ok || !payload?.counts) {
      setError(payload?.error ?? "Řízení se nepodařilo načíst.");
      return;
    }
    setData(payload);
    setError(null);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/centrum", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as (Payload & { error?: string }) | null;
        if (cancelled) return;
        if (!response.ok || !payload?.counts) {
          setError(payload?.error ?? "Řízení se nepodařilo načíst.");
          return;
        }
        setData(payload);
      })
      .catch(() => {
        if (!cancelled) setError("Řízení se nepodařilo načíst.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveBranch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/centrum", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update-branch",
        id: selected.id,
        branchName: form.get("branchName"),
        addressLine: form.get("addressLine"),
        city: form.get("city"),
        phone: form.get("phone"),
        isActive: form.get("isActive") === "on",
      }),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) {
      setError(payload?.error ?? "Prodejnu se nepodařilo uložit.");
      return;
    }
    setMessage("Prodejna je uložená.");
    setError(null);
    await load();
  }

  async function changeAdmin(action: "grant-admin" | "revoke-admin", userId: string) {
    const response = await fetch("/api/admin/centrum", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId }),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) {
      setError(payload?.error ?? "Přístup správce se nepodařilo změnit.");
      return;
    }
    setMessage(action === "grant-admin" ? "Správce je přidaný." : "Správce je odebraný.");
    setError(null);
    setAccountId("");
    await load();
  }

  const counts = data?.counts;

  return (
    <div className={styles.desk}>
      {section === "prehled" ? (
        <p className={styles.note}>
          Čísla jsou z databáze. Návštěvnost, placené Premium a reklama na sociálních sítích nemají vlastní měřicí zdroj, proto je tady nevymýšlím.
        </p>
      ) : null}
      {forcedSection ? null : (
        <nav className={styles.nav} aria-label="Sekce řízení">
          {SECTIONS.map((item) => (
            <button key={item.id} type="button" className={section === item.id ? styles.active : undefined} onClick={() => setSection(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
      )}
      {message ? <p className={styles.ok}>{message}</p> : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {data?.warnings.map((warning) => <p key={warning} className={styles.warning}>{warning}</p>)}

      {section === "prehled" && counts ? (
        <div className={styles.grid}>
          <article className={styles.metric}><strong>{counts.publishedLeaflets}</strong><span>letáků na webu</span></article>
          <article className={styles.metric}><strong>{counts.issues}</strong><span>letákových varování</span></article>
          <article className={styles.metric}><strong>{counts.anomalies}</strong><span>podezřelých cen ve vzorku</span></article>
          <article className={styles.metric}><strong>{counts.quarantine}</strong><span>položek v karanténě</span></article>
          <article className={styles.metric}><strong>{counts.branches}</strong><span>prodejen v přehledu</span></article>
          <article className={styles.metric}><strong>{counts.seoGaps}</strong><span>SEO mezer</span></article>
          <article className={styles.metric}><strong>{counts.admins}</strong><span>správců</span></article>
          <article className={styles.metric}><strong>{counts.imports}</strong><span>posledních importů</span></article>
        </div>
      ) : null}

      {section === "letaky" ? <LeafletAdmin /> : null}
      {section === "nabidky" ? <AdminP0Desk /> : null}

      {section === "obchody" ? (
        <section className={styles.card}>
          <h2>Prodejny</h2>
          <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void load(query); }}>
            <label>Hledat město nebo obchod<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <button className={styles.primary} type="submit">Hledat</button>
          </form>
          <div className={styles.list}>
            {data?.branches.map((branch) => (
              <button key={branch.id} type="button" className={styles.row} onClick={() => setSelected(branch)}>
                <strong>{branch.retailerId} · {branch.branchName}</strong>
                <span>{branch.city} · {branch.addressLine || "bez adresy"} · {branch.isActive ? "aktivní" : "vypnutá"}</span>
              </button>
            ))}
          </div>
          {selected ? (
            <form key={selected.id} className={styles.form} onSubmit={(event) => void saveBranch(event)}>
              <h2>Upravit {selected.branchName}</h2>
              <label>Název<input name="branchName" defaultValue={selected.branchName} required /></label>
              <label>Adresa<input name="addressLine" defaultValue={selected.addressLine} /></label>
              <label>Město<input name="city" defaultValue={selected.city} required /></label>
              <label>Telefon<input name="phone" defaultValue={selected.phone} /></label>
              <label><input name="isActive" type="checkbox" defaultChecked={selected.isActive} /> Aktivní prodejna</label>
              <button className={styles.primary} type="submit">Uložit prodejnu</button>
            </form>
          ) : null}
        </section>
      ) : null}

      {section === "obsah" ? (
        <section className={styles.card}>
          <h2>Texty webu</h2>
          <p className={styles.note}>Nadpisy, menu, patička, homepage a nastavení se upravují v sekcích Obsah, Menu, Domů a Nastavení. Koncept se publikuje až po kontrole a starší znění jde vrátit v historii položky.</p>
          <p><Link href="/admin?sekce=obsah">Otevřít texty</Link> · <Link href="/admin?sekce=menu">Menu</Link> · <Link href="/admin?sekce=homepage">Homepage</Link></p>
        </section>
      ) : null}

      {section === "seo" ? (
        <section className={styles.card}>
          <h2>Chybějící SEO</h2>
          <div className={styles.list}>
            {data?.content.length ? data.content.map((line) => <article key={line} className={styles.row}>{line}</article>) : <p className={styles.note}>Žádná mezera v načtených záznamech.</p>}
          </div>
          <p><Link href="/admin?sekce=seo">Upravit SEO texty</Link></p>
        </section>
      ) : null}

      {section === "importy" ? (
        <section className={styles.card}>
          <h2>Poslední importy</h2>
          <div className={styles.list}>
            {data?.imports.map((item) => (
              <article key={item.id} className={styles.row}>
                <strong>{item.sourceType} · dávka {item.batchNo ?? "—"}</strong>
                <span>{item.createdAt.slice(0, 16).replace("T", " ")} · raw {item.rawCount ?? "—"} · karanténa {item.quarantineCount ?? "—"} {item.note}</span>
              </article>
            ))}
          </div>
          <p><Link href="/admin/last-import">Detail počtů raw a karantény</Link></p>
        </section>
      ) : null}

      {section === "hlaseni" ? (
        <section className={styles.card}>
          <h2>Karanténa a podezřelé ceny</h2>
          <div className={styles.list}>
            {data?.quarantine.map((item) => (
              <article key={item.id} className={styles.row}>
                <strong>{item.storeId} · {item.name}</strong>
                <span>{item.reason} · {item.price ?? "bez ceny"}</span>
              </article>
            ))}
            {data?.anomalies.map((item) => (
              <article key={`a-${item.id}`} className={styles.row}>
                <strong>{item.storeId} · {item.name}</strong>
                <span>{item.severity} · {item.message} · {item.price ?? "bez ceny"}</span>
              </article>
            ))}
          </div>
          <p><Link href="/admin/quarantine">Karanténa</Link> · <Link href="/admin/review">Kontrola</Link> · <Link href="/admin/qa">QA</Link></p>
        </section>
      ) : null}

      {section === "uzivatele" ? (
        <section className={styles.card}>
          <h2>Správci</h2>
          <p className={styles.note}>Hesla se tady nezobrazují. Správce se přidává celým ID účtu. Vlastní přístup ani posledního správce tady nejde odebrat.</p>
          <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void changeAdmin("grant-admin", accountId); }}>
            <label>ID účtu<input value={accountId} onChange={(event) => setAccountId(event.target.value)} placeholder="00000000-0000-4000-8000-000000000000" /></label>
            <button className={styles.primary} type="submit">Přidat správce</button>
          </form>
          <div className={styles.list}>
            {data?.admins.map((admin) => (
              <article key={admin.id} className={styles.row}>
                <strong>{admin.label}</strong>
                <span>{admin.createdAt.slice(0, 10)}</span>
                <button className={styles.quiet} type="button" onClick={() => void changeAdmin("revoke-admin", admin.id)}>Odebrat</button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {section === "zrnka" ? (
        <section className={styles.card}>
          <h2>Zrnka</h2>
          {data?.beans.available ? (
            <div className={styles.list}>
              {data.beans.top.map((row) => <article key={row.account} className={styles.row}><strong>{row.account}</strong><span>{row.totalBeans} zrnek · série {row.streak} dní</span></article>)}
            </div>
          ) : <p className={styles.note}>Součty zrnek se nepodařilo načíst.</p>}
        </section>
      ) : null}

      {section === "premium" ? (
        <section className={styles.card}>
          <h2>Premium</h2>
          <p className={styles.note}>Placené předplatné, tarify, faktury a vratky nemají platební bránu. Dokud není napojená, administrace nevystavuje ceny ani tržby. Texty Premium se upravují v obsahu webu.</p>
          <p><Link href="/admin?sekce=obsah">Texty Premium</Link></p>
        </section>
      ) : null}

      {section === "asistent" ? (
        <section className={styles.card}>
          <h2>Asistent a Esterka</h2>
          <p className={styles.note}>Texty asistenta se mění v obsahu. Odpovědi nad nabídkami berou aktuální cenu a platnost z dat. Vypnutí vadné části je v nastavení webu, ne samostatným přepínačem tady.</p>
          <p><Link href="/admin?sekce=obsah">Texty</Link> · <Link href="/admin?sekce=nastaveni">Nastavení</Link></p>
        </section>
      ) : null}

      {section === "analytika" ? (
        <section className={styles.card}>
          <h2>Provozní ukazatele</h2>
          <p className={styles.note}>Měřené jsou letáky, prodejny, karanténa, vzorek cen a SEO mezery. Návštěvy, zdroje, konverze kampaní a tržby Premium se nezobrazují, protože ten zdroj v datech není.</p>
          {counts ? (
            <div className={styles.grid}>
              <article className={styles.metric}><strong>{counts.publishedLeaflets}/{counts.leaflets}</strong><span>zveřejněné letáky</span></article>
              <article className={styles.metric}><strong>{counts.inactiveBranches}</strong><span>vypnuté prodejny ve výběru</span></article>
              <article className={styles.metric}><strong>{counts.anomalies}</strong><span>ceny ke kontrole</span></article>
              <article className={styles.metric}><strong>{counts.seoGaps}</strong><span>stránky bez SEO</span></article>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
