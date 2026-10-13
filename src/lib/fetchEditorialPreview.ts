import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { applyOfferEditorial } from "@/lib/offerEditorial";
import { buildOfferPresentationModel, type OfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import type { OfferRow } from "@/lib/offerDisplay";
import { applyOfferAdminOverrides } from "@/lib/offerAdminOverrides";
import { applyOfferImageOverrides } from "@/lib/offerImageOverrides";
import { serializeOfferRouteDTO, type OfferRouteDTO } from "@/lib/offerRouteDto";

const EDITORIAL_PREVIEW_SELECT = [
  "id",
  "store_id",
  "extracted_name",
  "normalized_name",
  "price_total",
  "price_standard",
  "price_after_sale",
  "price_with_loyalty_card",
  "has_loyalty_card_price",
  "pack_qty",
  "pack_unit",
  "pack_unit_qty",
  "promo_type",
  "brand",
  "brand_type",
  "category",
  "subcategory",
  "unit_price_value",
  "unit_price_unit",
  "valid_from",
  "valid_to",
  "is_active_today",
  "image_url",
  "approved_image_key",
  "suggested_image_key",
  "image_key",
  "candidate_image_key",
  "product_family_key",
  "comparable_group_key",
  "review_status",
  "review_reason",
  "pipeline_version",
  "source_type",
] as const;

type PreviewLookupParams = {
  entityKey?: string | null;
  queueItemId?: string | null;
};

export type AdminEditorialPreviewDTO = OfferPresentationModel & {
  dto: OfferRouteDTO;
};

function toErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "Unknown error");
  }
  return String(error ?? "Unknown error");
}

async function mapPreviewRows(rows: OfferRow[]): Promise<AdminEditorialPreviewDTO[]> {
  const editorialRows = await applyOfferEditorial(rows);
  const overrideRows = await applyOfferAdminOverrides(editorialRows);
  const imageRows = await applyOfferImageOverrides(overrideRows);
  return imageRows.map((offer) => {
    const model = buildOfferPresentationModel(offer);
    return {
      ...model,
      dto: serializeOfferRouteDTO(offer, {
        routeMode: "admin",
        preparedPresentation: model,
        admin: {
          preview_model: "editorial",
          entity_key: model.entityKey,
          title_override: model.titleOverride ?? false,
          field_metadata_keys: Object.keys(model.fieldMetadata ?? {}).sort(),
        },
        auditFlags: ["admin_preview_extension"],
      }),
    };
  });
}

async function fetchPreviewRows(limit: number): Promise<OfferRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers_visible")
    .select(EDITORIAL_PREVIEW_SELECT.join(", "))
    .eq("is_active_today", true)
    .order("valid_to", { ascending: true, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`fetchEditorialPreview failed: ${error.message}`);
  }

  return ((data ?? []) as unknown) as OfferRow[];
}

async function fetchPreviewRowByLookup(
  params: PreviewLookupParams,
): Promise<OfferRow | null> {
  const entityKey = String(params.entityKey ?? "").trim();
  const queueItemId = String(params.queueItemId ?? "").trim();
  const supabase = getSupabaseAdmin();
  const selectList = EDITORIAL_PREVIEW_SELECT.join(", ");

  const runLookup = async (
    column: "product_family_key" | "comparable_group_key" | "id",
    value: string,
  ): Promise<OfferRow | null> => {
    const { data, error } = await supabase
      .from("offers_visible")
      .select(selectList)
      .eq(column, value)
      .order("is_active_today", { ascending: false })
      .order("valid_to", { ascending: true, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(1);

    if (error) {
      throw new Error(`fetchEditorialPreview item lookup failed (${column}): ${error.message}`);
    }

    return (((data ?? [])[0] ?? null) as unknown) as OfferRow | null;
  };

  if (entityKey) {
    const familyMatch = await runLookup("product_family_key", entityKey);
    if (familyMatch) return familyMatch;

    const groupMatch = await runLookup("comparable_group_key", entityKey);
    if (groupMatch) return groupMatch;
  }

  if (queueItemId) {
    const idMatch = await runLookup("id", queueItemId);
    if (idMatch) return idMatch;
  }

  return null;
}

const fetchEditorialPreviewCached = cache(
  async (limit = 12): Promise<AdminEditorialPreviewDTO[]> => {
    const safeLimit = Math.min(Math.max(1, limit), 20);

    try {
      const rows = await fetchPreviewRows(safeLimit);
      return mapPreviewRows(rows);
    } catch (error) {
      throw new Error(`fetchEditorialPreview failed: ${toErrorMessage(error)}`);
    }
  },
);

const fetchEditorialPreviewItemCached = cache(
  async (entityKey: string, queueItemId: string): Promise<AdminEditorialPreviewDTO | null> => {
    try {
      const row = await fetchPreviewRowByLookup({ entityKey, queueItemId });
      if (!row) return null;
      const models = await mapPreviewRows([row]);
      return models[0] ?? null;
    } catch (error) {
      throw new Error(`fetchEditorialPreview item failed: ${toErrorMessage(error)}`);
    }
  },
);

export async function fetchEditorialPreview(limit = 12): Promise<AdminEditorialPreviewDTO[]> {
  return fetchEditorialPreviewCached(limit);
}

export async function fetchEditorialPreviewItem(
  params: PreviewLookupParams,
): Promise<AdminEditorialPreviewDTO | null> {
  const entityKey = String(params.entityKey ?? "").trim();
  const queueItemId = String(params.queueItemId ?? "").trim();
  return fetchEditorialPreviewItemCached(entityKey, queueItemId);
}
