import type { SupabaseClient } from "@supabase/supabase-js";
import {
  RECOVERY_BRANCHES,
  RECOVERY_LEAFLETS,
  RECOVERY_OFFERS,
  RECOVERY_PIPELINE_NOTE,
} from "@/lib/recoveryCatalog";

export type RecoveredCatalogSeedResult = {
  status: "seeded" | "already_populated";
  offers: number;
  branches: number;
  leaflets: number;
  error?: string;
};

type CountClient = Pick<SupabaseClient, "from">;

export async function countRecoveredOffers(
  client: CountClient,
): Promise<number> {
  const { count, error } = await client
    .from("offers_raw")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function seedRecoveredCatalog(
  admin: CountClient,
): Promise<RecoveredCatalogSeedResult> {
  const existing = await countRecoveredOffers(admin);
  if (existing > 0) {
    return {
      status: "already_populated",
      offers: existing,
      branches: RECOVERY_BRANCHES.length,
      leaflets: RECOVERY_LEAFLETS.length,
    };
  }

  const branches = await admin.from("store_branches").upsert(RECOVERY_BRANCHES, {
    onConflict: "retailer_id,external_id",
  });
  if (branches.error) {
    throw new Error(`store_branches: ${branches.error.message}`);
  }

  const leaflets = await admin.from("leaflet_documents").upsert(RECOVERY_LEAFLETS, {
    onConflict: "internal_leaflet_key",
  });
  if (leaflets.error) {
    throw new Error(`leaflet_documents: ${leaflets.error.message}`);
  }

  const offerRows = RECOVERY_OFFERS.map((offer) => ({
    ...offer,
    pipeline_version: "recovery-rebuild",
    pipeline_note: RECOVERY_PIPELINE_NOTE,
  }));
  const offers = await admin.from("offers_raw").insert(offerRows);
  if (offers.error) {
    throw new Error(`offers_raw: ${offers.error.message}`);
  }

  return {
    status: "seeded",
    offers: RECOVERY_OFFERS.length,
    branches: RECOVERY_BRANCHES.length,
    leaflets: RECOVERY_LEAFLETS.length,
  };
}
