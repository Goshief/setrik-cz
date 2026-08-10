import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { OfferRow } from "@/lib/offerDisplay";

type GenerationImageRow = {
  batch_item_id: string;
  import_id: string;
  candidate_image_key: string | null;
  candidate_image_source: string | null;
  candidate_image_url: string | null;
  candidate_image_confidence: number | null;
  candidate_image_label: string | null;
  candidate_external_id: string | null;
  candidate_image_meta_json: Record<string, unknown> | null;
  image_status: string | null;
  approved_image_key: string | null;
  updated_at: string | null;
};

function offerKey(offer: Pick<OfferRow, "id" | "import_id">): string {
  return `${String(offer.import_id ?? "")}::${String(offer.id ?? "")}`;
}

function requestKey(row: Pick<GenerationImageRow, "import_id" | "batch_item_id">): string {
  return `${String(row.import_id ?? "")}::${String(row.batch_item_id ?? "")}`;
}

export async function enrichOffersWithGenerationImageState(
  offers: OfferRow[],
): Promise<OfferRow[]> {
  if (offers.length === 0) return offers;

  const ids = [...new Set(offers.map((offer) => String(offer.id ?? "")).filter(Boolean))];
  const importIds = [
    ...new Set(offers.map((offer) => String(offer.import_id ?? "")).filter(Boolean)),
  ];

  if (ids.length === 0 || importIds.length === 0) return offers;

  try {
    const admin = getSupabaseAdmin();
    const response = await admin
      .from("product_type_generation_requests")
      .select(
        "batch_item_id, import_id, candidate_image_key, candidate_image_source, candidate_image_url, candidate_image_confidence, candidate_image_label, candidate_external_id, candidate_image_meta_json, image_status, approved_image_key, updated_at",
      )
      .eq("source_table", "offers_raw")
      .in("batch_item_id", ids)
      .in("import_id", importIds)
      .order("updated_at", { ascending: false });

    if (response.error || !response.data) {
      return offers;
    }

    const latestByOfferKey = new Map<string, GenerationImageRow>();
    for (const row of response.data as GenerationImageRow[]) {
      const key = requestKey(row);
      if (!latestByOfferKey.has(key)) {
        latestByOfferKey.set(key, row);
      }
    }

    return offers.map((offer) => {
      const request = latestByOfferKey.get(offerKey(offer));
      if (!request) return offer;

      return {
        ...offer,
        approved_image_key: request.approved_image_key ?? offer.approved_image_key ?? null,
        candidate_image_key: request.candidate_image_key ?? offer.candidate_image_key ?? null,
        candidate_image_source:
          request.candidate_image_source ?? offer.candidate_image_source ?? null,
        candidate_image_url: request.candidate_image_url ?? offer.candidate_image_url ?? null,
        candidate_image_confidence:
          request.candidate_image_confidence ?? offer.candidate_image_confidence ?? null,
        candidate_image_label:
          request.candidate_image_label ?? offer.candidate_image_label ?? null,
        candidate_external_id:
          request.candidate_external_id ?? offer.candidate_external_id ?? null,
        candidate_image_meta_json:
          request.candidate_image_meta_json ?? offer.candidate_image_meta_json ?? null,
        image_status: request.image_status ?? offer.image_status ?? null,
      };
    });
  } catch {
    return offers;
  }
}
