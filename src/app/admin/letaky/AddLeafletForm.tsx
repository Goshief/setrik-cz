"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ADMIN_LEAFLET_RETAILERS } from "@/lib/adminLeafletInput";

export type AdminVisibleLeaflet = {
  id: string;
  retailer_id: string;
  filename: string | null;
  valid_from: string;
  valid_to: string;
};

export function AddLeafletForm({ leaflets }: { leaflets: AdminVisibleLeaflet[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const form = event.currentTarget;
    const response = await fetch("/api/admin/letaky", {
      method: "POST",
      body: new FormData(form),
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => null) as { error?: string; title?: string; validFrom?: string; validTo?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Leták se nepodařilo uložit.");
      return;
    }
    form.reset();
    setMessage(`Uloženo: ${payload?.title ?? "leták"}. Na webu je vidět, když dnešek spadá do ${payload?.validFrom ?? ""}–${payload?.validTo ?? ""}.`);
    router.refresh();
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/admin/letaky?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    setBusy(false);
    if (!response.ok) {
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      setError(payload?.error ?? "Leták se nepodařilo smazat.");
      return;
    }
    router.refresh();
  }

  return (
    <div style={{ display: "grid", gap: 28 }}>
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 14, maxWidth: 640 }}>
        <label style={{ display: "grid", gap: 6 }}>
          Obchod
          <select name="retailerId" required defaultValue="lidl">
            {ADMIN_LEAFLET_RETAILERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          Název
          <input name="title" required minLength={2} maxLength={140} placeholder="Např. Penny 30. 9.–6. 10." />
        </label>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <label style={{ display: "grid", gap: 6 }}>Platí od<input name="validFrom" type="date" required /></label>
          <label style={{ display: "grid", gap: 6 }}>Platí do<input name="validTo" type="date" required /></label>
        </div>
        <label style={{ display: "grid", gap: 6 }}>
          PDF soubor
          <input name="pdf" type="file" accept="application/pdf,.pdf" />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          Nebo odkaz na PDF obchodu
          <input name="pdfUrl" type="url" placeholder="https://…" />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          Titulka (volitelné)
          <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" />
        </label>
        <button type="submit" disabled={busy} style={{ justifySelf: "start", fontWeight: 800 }}>
          {busy ? "Ukládám…" : "Přidat leták"}
        </button>
        {message ? <p role="status">{message}</p> : null}
        {error ? <p role="alert">{error}</p> : null}
      </form>

      <section>
        <h2>Teď viditelné na /letaky</h2>
        {leaflets.length === 0 ? <p>Žádný leták právě neplatí.</p> : (
          <ul style={{ display: "grid", gap: 10, padding: 0, listStyle: "none" }}>
            {leaflets.map((leaflet) => (
              <li key={leaflet.id} style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
                <span><strong>{leaflet.retailer_id}</strong> · {leaflet.filename ?? "Leták"} · {leaflet.valid_from}–{leaflet.valid_to}</span>
                <button type="button" disabled={busy} onClick={() => void remove(leaflet.id)}>Smazat</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
