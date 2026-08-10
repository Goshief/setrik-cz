import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import type { OfferRow } from "../src/lib/offerDisplay";
import {
  offerImageFallbackUrl,
  resolveOfferImageDecision,
} from "../src/lib/offerImageTrust";

loadEnvConfig(process.cwd());

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Supabase read-only environment is not configured.");
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const SELECT_COLUMNS = [
  "id",
  "extracted_name",
  "normalized_name",
  "brand",
  "category",
  "image_url",
  "approved_image_key",
  "image_key",
  "image_admin_approved",
  "image_shadow_disabled",
  "display_image_source_type",
].join(",");

async function loadOffers(): Promise<OfferRow[]> {
  const rows: OfferRow[] = [];
  const pageSize = 500;

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("offers_visible")
      .select(SELECT_COLUMNS)
      .range(from, from + pageSize - 1);

    if (error) throw error;
    rows.push(...((data ?? []) as unknown as OfferRow[]));
    if ((data?.length ?? 0) < pageSize) return rows;
  }
}

function increment(counter: Map<string, number>, key: string): void {
  counter.set(key, (counter.get(key) ?? 0) + 1);
}

function sortedCounter(counter: Map<string, number>) {
  return [...counter.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "cs-CZ"))
    .map(([key, count]) => ({ key, count }));
}

async function main(): Promise<void> {
  const offers = await loadOffers();
  const illustrationKeys = new Map<string, number>();
  const placeholderNames = new Map<string, number>();
  let approvedSpecific = 0;
  let sourceImages = 0;
  let illustrations = 0;
  let placeholders = 0;

  for (const offer of offers) {
    const decision = resolveOfferImageDecision(offer);
    const fallbackUrl = offerImageFallbackUrl(decision, offer);

    if (String(offer.image_url ?? "").trim()) sourceImages += 1;
    if (decision.confidence === "exact" && decision.displayUrl) {
      approvedSpecific += 1;
    } else if (fallbackUrl) {
      illustrations += 1;
      const key =
        new URL(fallbackUrl).pathname.split("/").at(-1) ?? fallbackUrl;
      increment(illustrationKeys, decodeURIComponent(key));
    } else {
      placeholders += 1;
      const name =
        String(
          offer.normalized_name_canonical ??
            offer.normalized_name ??
            offer.extracted_name ??
            "(bez názvu)",
        ).trim() || "(bez názvu)";
      const category = String(offer.category ?? "(bez kategorie)").trim();
      increment(placeholderNames, `${name} | ${category || "(bez kategorie)"}`);
    }
  }

  console.log(
    JSON.stringify(
      {
        total: offers.length,
        approvedSpecific,
        sourceImages,
        illustrations,
        placeholders,
        illustrationKeys: sortedCounter(illustrationKeys),
        topPlaceholders: sortedCounter(placeholderNames).slice(0, 30),
      },
      null,
      2,
    ),
  );
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : JSON.stringify(error, null, 2),
  );
  process.exitCode = 1;
});
