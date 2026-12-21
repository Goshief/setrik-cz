import type { OfferRow } from "@/lib/offerDisplay";
import {
  getProductTypeImageUrl,
  PRODUCT_TYPE_IMAGE_KEYS,
  inferProductTypeImageKey,
  isGenericProductTypeStorageKey,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";

export type OfferImageConfidence =
  | "exact"
  | "probable"
  | "product_type"
  | "category"
  | "untrusted"
  | "missing";

export type OfferImageSource =
  | "approved_product_asset"
  | "admin_approved_asset"
  | "approved_product_type"
  | "leaflet_crop"
  | "candidate_asset"
  | "legacy_asset"
  | "suggested_product_type"
  | "inferred_product_type"
  | "category_fallback"
  | "unresolved_primary_asset"
  | "none";

export type OfferImageDecision = {
  /** Jediná URL, kterou smí UI a SEO prezentovat jako obrázek produktu. */
  displayUrl: string | null;
  /** Auditní kandidát; nesmí se bez dalšího schválení renderovat jako produkt. */
  candidateUrl: string | null;
  confidence: OfferImageConfidence;
  source: OfferImageSource;
  reason: string;
};

/**
 * Obecný produktový typ smí UI použít jen jako zřetelně ilustrační fallback,
 * pokud nebyl explicitně schválen automatickým/admin procesem.
 * Neschválené kandidáty konkrétních produktů zůstávají pouze auditními daty.
 */
export function offerImageFallbackUrl(
  decision: OfferImageDecision,
  offer?: OfferRow,
): string | null {
  if (
    decision.confidence === "product_type" ||
    decision.confidence === "category"
  ) {
    return decision.candidateUrl;
  }
  if (!offer) return null;

  const inferredKey = inferProductTypeImageKey(
    offer.extracted_name,
    offer.brand,
    offer.normalized_name,
    offer.product_family_key,
    offer.normalized_name_canonical,
    offer.category,
  );
  const inferredUrl = inferredKey ? keyUrl(inferredKey) : null;
  return inferredUrl && inferredUrl !== decision.displayUrl
    ? inferredUrl
    : null;
}

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function isTrue(value: unknown): boolean {
  return (
    value === true ||
    (typeof value === "string" &&
      ["true", "t", "1"].includes(value.trim().toLowerCase()))
  );
}

function httpsUrl(value: unknown): string | null {
  const url = text(value);
  return /^https:\/\//i.test(url) ? url : null;
}

/**
 * Sjednotí klíč se stejným tvarem, který `getProductTypeImageUrl` ukládá do bucketu:
 * bez prefixu `product-types/` a s příponou. Bez toho `isTrustedProductTypeStorageKey`
 * odmítne platné schválené klíče bez extension → falešné „Bez obrázku“.
 */
function normalizeOfferStorageKey(raw: string): string {
  const clean = raw
    .trim()
    .replace(/^\/+/, "")
    .replace(/^product-types\/+/i, "");
  if (!clean) return "";
  if (/\.(png|jpg|jpeg|webp)$/i.test(clean)) return clean;
  return `${clean}.png`;
}

function keyUrl(value: unknown): string | null {
  const key = text(value);
  if (!key) return null;
  const normalized = normalizeOfferStorageKey(key);
  if (!normalized || !isTrustedProductTypeStorageKey(normalized)) return null;
  return getProductTypeImageUrl(normalized);
}

/**
 * Když DB už nese schválený klíč i absolutní veřejnou URL stejného objektu,
 * použijeme ji přímo. Tím veřejné karty nejsou závislé na tom, zda je při
 * Cloudflare SSR dostupná NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL.
 */
function approvedStorageUrlFromOffer(offer: OfferRow): string | null {
  const rawKey = text(offer.approved_image_key);
  const rawUrl = httpsUrl(offer.image_url);
  if (!rawKey || !rawUrl) return null;

  const key = normalizeOfferStorageKey(rawKey);
  if (!key || !isTrustedProductTypeStorageKey(key)) return null;

  try {
    const url = new URL(rawUrl);
    if (url.username || url.password) return null;
    const marker = "/storage/v1/object/public/product-types/";
    const markerIndex = url.pathname.indexOf(marker);
    if (markerIndex < 0) return null;
    const objectPath = decodeURIComponent(
      url.pathname.slice(markerIndex + marker.length),
    ).replace(/^\/+/, "");
    if (objectPath !== key) return null;
    // The verified catalog PNGs have WebP siblings in the same bucket.
    // Preserve the host and the persisted key; do not guess variants for
    // custom product assets or for unapproved leaflet/candidate URLs.
    if (
      PRODUCT_TYPE_IMAGE_KEYS.some((catalogKey) => catalogKey === objectPath) ||
      objectPath === "Croissant.png"
    ) {
      url.pathname = url.pathname.replace(/\.png$/, ".webp");
    }
    return url.toString();
  } catch {
    return null;
  }
}

function keyDecision(
  rawKey: unknown,
  options: {
    approved: boolean;
    exactSource: OfferImageSource;
    genericSource: OfferImageSource;
  },
): OfferImageDecision | null {
  const key = text(rawKey);
  if (!key) return null;
  const normalized = normalizeOfferStorageKey(key);
  const url = keyUrl(normalized);
  if (!url) {
    return {
      displayUrl: null,
      candidateUrl: null,
      confidence: "untrusted",
      source: options.exactSource,
      reason: "Klíč obrázku není bezpečný objekt podporovaného storage.",
    };
  }
  if (isGenericProductTypeStorageKey(normalized)) {
    return {
      displayUrl: options.approved ? url : null,
      candidateUrl: url,
      confidence: "product_type",
      source: options.genericSource,
      reason: options.approved
        ? "Produktový typ byl explicitně schválen pro veřejné ilustrační zobrazení."
        : "Asset reprezentuje obecný produktový typ, nikoli konkrétní nabídku.",
    };
  }
  if (options.approved) {
    return {
      displayUrl: url,
      candidateUrl: url,
      confidence: "exact",
      source: options.exactSource,
      reason:
        "Produktově specifický storage asset má explicitní schválení.",
    };
  }
  return {
    displayUrl: null,
    candidateUrl: url,
    confidence: "probable",
    source: options.exactSource,
    reason:
      "Produktově specifický kandidát nemá explicitní schválení pro veřejné zobrazení.",
  };
}

/**
 * Jediný kontrakt důvěryhodnosti obrázku pro karty, detail, shopping a SEO.
 * Pouze `displayUrl` smí být vykreslena jako fotografie konkrétního produktu.
 */
export function resolveOfferImageDecision(
  offer: OfferRow,
): OfferImageDecision {
  const directApprovedUrl = approvedStorageUrlFromOffer(offer);
  if (directApprovedUrl) {
    const normalized = normalizeOfferStorageKey(text(offer.approved_image_key));
    const generic = isGenericProductTypeStorageKey(normalized);
    return {
      displayUrl: directApprovedUrl,
      candidateUrl: directApprovedUrl,
      confidence: generic ? "product_type" : "exact",
      source: generic ? "approved_product_type" : "approved_product_asset",
      reason: generic
        ? "Schválený produktový typ používá přímo ověřenou veřejnou Storage URL z databáze."
        : "Schválený produktový asset používá přímo ověřenou veřejnou Storage URL z databáze.",
    };
  }

  const approved = keyDecision(offer.approved_image_key, {
    approved: true,
    exactSource: "approved_product_asset",
    genericSource: "approved_product_type",
  });
  const raw = offer as OfferRow & {
    image_admin_approved?: unknown;
    image_shadow_disabled?: unknown;
    display_image_source_type?: string | null;
  };
  // Shadow/donor sloupce (shadow_donor_*) v repu chybí — žádný donor join.
  // Admin `image_key` jen při image_admin_approved a bez image_shadow_disabled.
  const shadowDisabled = isTrue(raw.image_shadow_disabled);
  const adminApproved =
    isTrue(raw.image_admin_approved) && !shadowDisabled
      ? keyDecision(offer.image_key, {
          approved: true,
          exactSource: "admin_approved_asset",
          genericSource: "approved_product_type",
        })
      : null;

  // Vlastní schválený asset má přednost; admin exact až potom.
  if (approved?.confidence === "exact") return approved;
  if (adminApproved?.confidence === "exact") return adminApproved;
  if (approved) return approved;
  if (adminApproved) return adminApproved;

  const leaflet = httpsUrl(offer.image_url);
  if (leaflet) {
    return {
      displayUrl: null,
      candidateUrl: leaflet,
      confidence: "probable",
      source: "leaflet_crop",
      reason:
        "Zdrojový ořez může odpovídat nabídce, ale nemá doložené produktové schválení.",
    };
  }
  if (text(offer.image_url)) {
    return {
      displayUrl: null,
      candidateUrl: null,
      confidence: "untrusted",
      source: "leaflet_crop",
      reason: "Zdrojový obrázek není bezpečná HTTPS URL.",
    };
  }

  const candidateUrl = httpsUrl(offer.candidate_image_url);
  if (candidateUrl) {
    return {
      displayUrl: null,
      candidateUrl,
      confidence: "probable",
      source: "candidate_asset",
      reason: "Kandidát obrázku nebyl schválen pro veřejné zobrazení.",
    };
  }

  const legacy = keyDecision(offer.image_key, {
    approved: false,
    exactSource: "legacy_asset",
    genericSource:
      text(raw.display_image_source_type).toLowerCase() === "category"
        ? "category_fallback"
        : "suggested_product_type",
  });
  if (legacy) {
    return legacy.source === "category_fallback"
      ? { ...legacy, confidence: "category" }
      : legacy;
  }

  const candidate = keyDecision(offer.candidate_image_key, {
    approved: false,
    exactSource: "candidate_asset",
    genericSource: "suggested_product_type",
  });
  if (candidate) return candidate;

  const suggested = keyDecision(offer.suggested_image_key, {
    approved: false,
    exactSource: "candidate_asset",
    genericSource: "suggested_product_type",
  });
  if (suggested) return suggested;

  const inferredKey = inferProductTypeImageKey(
    offer.extracted_name,
    offer.brand,
    offer.normalized_name,
    offer.product_family_key,
    offer.normalized_name_canonical,
    offer.category,
  );
  const inferredUrl = inferredKey ? keyUrl(inferredKey) : null;
  if (inferredUrl) {
    return {
      displayUrl: null,
      candidateUrl: inferredUrl,
      confidence: "product_type",
      source: "inferred_product_type",
      reason:
        "Obrázek byl odvozen pouze z názvu nebo produktové rodiny a není fotografií konkrétní nabídky.",
    };
  }

  if (text(offer.primary_image_asset_id)) {
    return {
      displayUrl: null,
      candidateUrl: null,
      confidence: "untrusted",
      source: "unresolved_primary_asset",
      reason:
        "Nabídka odkazuje na asset ID, ale veřejný kontrakt neposkytuje ověřenou URL.",
    };
  }

  return {
    displayUrl: null,
    candidateUrl: null,
    confidence: "missing",
    source: "none",
    reason: "Pro nabídku není dostupný žádný obrazový kandidát.",
  };
}
