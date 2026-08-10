import type { OfferRow } from "@/lib/offerDisplay";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export type OfferAdminOverride = {
  offer_id: string;
  image_url_override: string | null;
  title_override: string | null;
  price_override: number | null;
  badge_override: string | null;
  featured_override: boolean | null;
  updated_at: string | null;
};

export type OfferAdminOverrideInput = {
  offerId: string;
  /** Když chybí tabulka offer_admin_overrides, fallback zapisuje i pod tímto entity_key. */
  entityKey?: string | null;
  imageUrl: string | null;
  title: string | null;
  price: number | null;
  badge: string | null;
  featured: boolean | null;
};

function parsePayloadPrice(payload: Record<string, unknown>): number | null {
  const raw = payload.current_price ?? payload.price;
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) return raw;
  if (typeof raw === "string") {
    const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
}

function isMissingOverrideTableError(error: { message?: string; code?: string }) {
  return (
    error.message?.includes("does not exist") ||
    error.message?.includes("schema cache") ||
    error.code === "42P01" ||
    error.code === "PGRST205"
  );
}

function cleanText(value: string | null | undefined): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : null;
}

function cleanImageUrl(value: string | null | undefined): string | null {
  const text = cleanText(value);
  if (!text) return null;
  if (/placehold\.co\//i.test(text)) return null;
  return text;
}

function cleanPrice(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Number(value.toFixed(2));
}

export async function loadOfferAdminOverrides(
  offerIds: Array<string | number>,
): Promise<Map<string, OfferAdminOverride>> {
  const ids = [...new Set(offerIds.map((id) => String(id)).filter(Boolean))];
  if (ids.length === 0) return new Map();

  const { data, error } = await getSupabaseAdmin()
    .from("offer_admin_overrides")
    .select(
      "offer_id, image_url_override, title_override, price_override, badge_override, featured_override, updated_at",
    )
    .in("offer_id", ids);

  if (error) {
    if (isMissingOverrideTableError(error)) {
      const fallback = await getSupabaseAdmin()
        .from("product_editorial_overrides")
        .select("entity_key, admin_override_payload, updated_at")
        .in(
          "entity_key",
          ids.map((id) => `offer:${id}`),
        );
      if (fallback.error) throw fallback.error;
      return new Map(
        ((fallback.data ?? []) as Array<{
          entity_key: string;
          admin_override_payload: Record<string, unknown> | null;
          updated_at: string | null;
        }>).map((row) => {
          const payload = row.admin_override_payload ?? {};
          const offerId = row.entity_key.replace(/^offer:/, "");
          return [
            offerId,
            {
              offer_id: offerId,
              image_url_override:
                typeof payload.image_url === "string" ? cleanImageUrl(payload.image_url) : null,
              title_override:
                typeof payload.title === "string" ? payload.title : null,
              // Editorial payload uses current_price; legacy fallback used price.
              price_override: parsePayloadPrice(payload),
              badge_override:
                typeof payload.promo_badge === "string" ? payload.promo_badge : null,
              featured_override:
                typeof payload.featured === "boolean" ? payload.featured : null,
              updated_at: row.updated_at,
            },
          ];
        }),
      );
    }
    throw error;
  }

  return new Map(
    ((data ?? []) as OfferAdminOverride[]).map((row) => [
      String(row.offer_id),
      row,
    ]),
  );
}

export async function loadOfferAdminOverride(
  offerId: string | number,
): Promise<OfferAdminOverride | null> {
  return (await loadOfferAdminOverrides([offerId])).get(String(offerId)) ?? null;
}

export async function upsertOfferAdminOverride(
  input: OfferAdminOverrideInput,
): Promise<OfferAdminOverride> {
  const existing = await loadOfferAdminOverride(input.offerId);
  const payload = {
    offer_id: String(input.offerId),
    // Null z formuláře = beze změny (ne mazání dřívějšího override).
    image_url_override:
      input.imageUrl === null
        ? (existing?.image_url_override ?? null)
        : cleanImageUrl(input.imageUrl),
    title_override: cleanText(input.title) ?? existing?.title_override ?? null,
    price_override: cleanPrice(input.price) ?? existing?.price_override ?? null,
    badge_override: cleanText(input.badge) ?? existing?.badge_override ?? null,
    featured_override:
      input.featured === null || input.featured === undefined
        ? (existing?.featured_override ?? null)
        : input.featured,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await getSupabaseAdmin()
    .from("offer_admin_overrides")
    .upsert(payload, { onConflict: "offer_id" })
    .select(
      "offer_id, image_url_override, title_override, price_override, badge_override, featured_override, updated_at",
    )
    .single();

  if (error) {
    if (!isMissingOverrideTableError(error)) throw error;
    /**
     * Tabulka offer_admin_overrides v tomto prostředí často chybí.
     * Když volající zároveň ukládá přes product_editorial_overrides (entityKey),
     * sem už nezapisujeme — jinak bychom přepsali celý admin_override_payload
     * jen několika poli.
     */
    const entityKey = cleanText(input.entityKey);
    if (entityKey) {
      return payload;
    }
    const fallbackKey = `offer:${payload.offer_id}`;
    const existingEditorial = await getSupabaseAdmin()
      .from("product_editorial_overrides")
      .select("admin_override_payload")
      .eq("entity_key", fallbackKey)
      .maybeSingle();
    if (existingEditorial.error) throw existingEditorial.error;
    const previous = (existingEditorial.data?.admin_override_payload ?? {}) as Record<
      string,
      unknown
    >;
    const nextPrice = payload.price_override ?? parsePayloadPrice(previous);
    const fallbackPayload = {
      entity_key: fallbackKey,
      entity_key_type: "offer_id",
      admin_override_payload: {
        ...previous,
        ...(payload.title_override != null ? { title: payload.title_override } : {}),
        ...(payload.image_url_override != null
          ? { image_url: payload.image_url_override }
          : {}),
        ...(nextPrice != null
          ? { price: nextPrice, current_price: nextPrice }
          : {}),
        ...(payload.badge_override != null
          ? { promo_badge: payload.badge_override }
          : {}),
        ...(payload.featured_override != null
          ? { featured: payload.featured_override }
          : {}),
      },
      admin_lock_ai: true,
      updated_at: payload.updated_at,
    };
    const fallback = await getSupabaseAdmin()
      .from("product_editorial_overrides")
      .upsert(fallbackPayload, { onConflict: "entity_key" });
    if (fallback.error) throw fallback.error;
    return payload;
  }
  return data as OfferAdminOverride;
}

export function applyOfferAdminOverride(
  offer: OfferRow,
  override: OfferAdminOverride | null | undefined,
): OfferRow {
  if (!override) return offer;

  const price =
    override.price_override != null && Number.isFinite(Number(override.price_override))
      ? Number(override.price_override)
      : null;

  return {
    ...offer,
    extracted_name: override.title_override ?? offer.extracted_name,
    editorial_title: override.title_override ?? offer.editorial_title,
    editorial_image_url: override.image_url_override ?? offer.editorial_image_url,
    editorial_promo_badge: override.badge_override ?? offer.editorial_promo_badge,
    editorial_featured:
      override.featured_override ?? offer.editorial_featured ?? false,
    price_total: price ?? offer.price_total,
    price_total_type: price != null ? "admin_override" : offer.price_total_type,
    editorial_source_metadata: {
      ...(offer.editorial_source_metadata ?? {}),
      ...(override.title_override
        ? {
            title: {
              source: "override" as const,
              confidence: 1,
              updated_at: override.updated_at,
              pipeline_version: "offer_admin_overrides_v1",
              value: override.title_override,
            },
          }
        : {}),
      ...(override.image_url_override
        ? {
            image_url: {
              source: "override" as const,
              confidence: 1,
              updated_at: override.updated_at,
              pipeline_version: "offer_admin_overrides_v1",
              value: override.image_url_override,
            },
          }
        : {}),
      ...(price != null
        ? {
            price_total: {
              source: "override" as const,
              confidence: 1,
              updated_at: override.updated_at,
              pipeline_version: "offer_admin_overrides_v1",
              value: price,
            },
          }
        : {}),
      ...(override.badge_override
        ? {
            promo_badge: {
              source: "override" as const,
              confidence: 1,
              updated_at: override.updated_at,
              pipeline_version: "offer_admin_overrides_v1",
              value: override.badge_override,
            },
          }
        : {}),
    },
  };
}

export async function applyOfferAdminOverrides(
  offers: OfferRow[],
): Promise<OfferRow[]> {
  const overrides = await loadOfferAdminOverrides(offers.map((offer) => offer.id));
  if (overrides.size === 0) return offers;
  return offers.map((offer) =>
    applyOfferAdminOverride(offer, overrides.get(String(offer.id))),
  );
}
