import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";

export type CanonicalProductImage = {
  imageUrl: string;
  altText: string | null;
  imageRole: "exact" | "representative";
};

export function buildPrimaryProductImageEndpoint(
  supabaseUrl: string,
  offerId: string,
): URL {
  const endpoint = new URL(
    "/rest/v1/rpc/get_primary_product_image_for_offer",
    supabaseUrl,
  );
  endpoint.searchParams.set("p_offer_id", offerId);
  return endpoint;
}

export async function fetchPrimaryProductImageForOffer(
  offerId: string,
): Promise<CanonicalProductImage | null> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) return null;

  const response = await createResilientFetch(8_000)(
    buildPrimaryProductImageEndpoint(supabaseUrl, offerId),
    {
      method: "GET",
      headers: {
        accept: "application/json",
        apikey: publishableKey,
      },
      cache: "no-store",
    },
  );
  if (!response.ok) return null;

  const rows = (await response.json()) as Array<{
    image_url?: unknown;
    alt_text?: unknown;
    image_role?: unknown;
  }>;
  const row = rows[0];
  if (!row || typeof row.image_url !== "string" || !row.image_url.startsWith("https://")) {
    return null;
  }

  return {
    imageUrl: row.image_url,
    altText: typeof row.alt_text === "string" && row.alt_text.trim()
      ? row.alt_text.trim()
      : null,
    imageRole: row.image_role === "exact" ? "exact" : "representative",
  };
}
