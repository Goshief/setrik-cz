"use client";

import { useState } from "react";
import type { OfferAdminOverrideDetail } from "@/lib/offerAdminOverrideDetail";

type Props = {
  initialOffer: OfferAdminOverrideDetail;
};

export function OfferAdminOverrideEditor({ initialOffer }: Props) {
  const [offer, setOffer] = useState(initialOffer);
  const [title, setTitle] = useState(
    initialOffer.override?.title_override ?? initialOffer.title,
  );
  const [imageUrl, setImageUrl] = useState(
    initialOffer.override?.image_url_override ?? initialOffer.imageUrl ?? "",
  );
  const [price, setPrice] = useState(
    initialOffer.override?.price_override != null
      ? String(initialOffer.override.price_override)
      : initialOffer.price != null
        ? String(initialOffer.price)
        : "",
  );
  const [badge, setBadge] = useState(
    initialOffer.override?.badge_override ?? initialOffer.badge,
  );
  const [featured, setFeatured] = useState(
    initialOffer.override?.featured_override ?? initialOffer.featured,
  );
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/offer-override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          offerId: offer.offerId,
          title,
          imageUrl,
          price,
          badge,
          featured,
        }),
      });
      const payload = (await response.json()) as
        | { ok?: boolean; offer?: OfferAdminOverrideDetail; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.offer) {
        throw new Error(payload?.error ?? "Ulozeni selhalo.");
      }
      setOffer(payload.offer);
      setStatus("Ulozeno do public.offer_admin_overrides.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ulozeni selhalo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      style={{
        display: "grid",
        gap: 18,
        padding: 20,
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: 12,
      }}
    >
      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ color: "#64748b", fontSize: 13 }}>offer_id</span>
        <strong data-testid="admin-offer-id">{offer.offerId}</strong>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: 18 }}>
        <div
          style={{
            width: 180,
            aspectRatio: "1 / 1",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            overflow: "hidden",
            background: "#f8fafc",
            display: "grid",
            placeItems: "center",
          }}
        >
          {offer.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={offer.imageUrl}
              alt={offer.title}
              data-testid="admin-offer-image"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <span>placeholder</span>
          )}
        </div>

        <div style={{ display: "grid", gap: 10 }}>
          <h2 data-testid="admin-offer-title" style={{ margin: 0 }}>
            {offer.title}
          </h2>
          <div data-testid="admin-offer-store">{offer.store}</div>
          <div data-testid="admin-offer-price">
            {offer.price != null ? `${offer.price} Kč` : "Cena neni nastavena"}
          </div>
          <div data-testid="admin-offer-badge">{offer.badge}</div>
        </div>
      </div>

      <label style={{ display: "grid", gap: 6 }}>
        Title
        <input
          data-testid="admin-title-input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        Image URL
        <input
          data-testid="admin-image-url-input"
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
        />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        Price
        <input
          data-testid="admin-price-input"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
      </label>
      <label style={{ display: "grid", gap: 6 }}>
        Badge
        <input
          data-testid="admin-badge-input"
          value={badge}
          onChange={(event) => setBadge(event.target.value)}
        />
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          data-testid="admin-featured-input"
          type="checkbox"
          checked={featured}
          onChange={(event) => setFeatured(event.target.checked)}
        />
        Featured / topovani
      </label>

      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button
          data-testid="admin-save-offer-override"
          type="button"
          onClick={save}
          disabled={saving}
        >
          {saving ? "Ukladam..." : "Ulozit"}
        </button>
        {status ? <span role="status">{status}</span> : null}
      </div>
    </section>
  );
}
