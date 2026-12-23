import { getSupabase } from "./supabaseClient";
import { buildOffersRawInsertRow } from "./buildOffersRawInsertRow";
import {
  classifyImportProduct,
  type ImportProduct,
  type QuarantineReason,
} from "./importClassify";
import { parseImportPrice } from "./parseImportPrice";
import { parseImportId, type ImportId } from "./offerId";
import { decideSeoIdentity } from "./publicSeoImportPolicy";
import type { SupabaseClient } from "@supabase/supabase-js";

export type {
  ClassifyResult,
  ImportProduct,
  QuarantineReason,
} from "./importClassify";
export { classifyImportProduct } from "./importClassify";

export type { ReviewReason, ReviewStatus } from "./computeReviewFields";
export { computeReviewFields } from "./computeReviewFields";

export type ImportBatchResult = {
  /** UUID řádku v `imports`. */
  importId: ImportId;
  insertedRaw: number;
  insertedQuarantine: number;
  seoIdentityPreview?: { existing: number; review: number; unavailable: boolean };
};

/**
 * Volitelná metadata **dávky** — ukládá se do `imports.meta` (jsonb).
 * Sloupce `batch_no`, `source_url` na úrovni tabulky `imports` doplníš v Supabase;
 * dokud nejsou, použij tyto klíče v `meta`.
 */
export type ImportBatchMeta = {
  batch_no?: string | number;
  note?: string;
  source_url?: string;
  source_type?: string;
  [key: string]: unknown;
};

export type ImportRunOptions = {
  /** Ukládá se do `imports.source` (text). */
  source?: string | null;
  /** Ukládá se do `imports.meta`. */
  meta?: ImportBatchMeta;
};

/**
 * Starší DB: `reason` / `payload` jsonb. Nově: jen `quarantine_reason` + text `notes` (JSON payload).
 */
async function insertQuarantine(
  supabase: SupabaseClient,
  importId: ImportId,
  quarantineReason: QuarantineReason,
  payload: object,
): Promise<void> {
  const base = { import_id: importId, payload };

  const tryWithPayload = await supabase.from("offers_quarantine").insert({
    ...base,
    quarantine_reason: quarantineReason,
  });
  if (!tryWithPayload.error) return;

  const tryLegacy = await supabase.from("offers_quarantine").insert({
    ...base,
    reason: quarantineReason,
  });
  if (!tryLegacy.error) return;

  const tryNotesOnly = await supabase.from("offers_quarantine").insert({
    import_id: importId,
    quarantine_reason: quarantineReason,
    notes: JSON.stringify(payload),
  });
  if (!tryNotesOnly.error) return;

  throw new Error(
    `offers_quarantine: ${tryNotesOnly.error.message} (zkoušeno payload+jsonb, reason, notes).`,
  );
}

function buildImportsInsertPayload(options?: ImportRunOptions): Record<string, unknown> {
  const meta = options?.meta ?? {};
  /** Schéma Supabase: source_type NOT NULL, source_url, note (bez source/meta). */
  return {
    source_type: String(
      (meta as { source_type?: string }).source_type ?? "leaflet",
    ),
    source_url:
      (meta as { source_url?: string | null }).source_url ?? null,
    note:
      [
        options?.source ? `source:${options.source}` : null,
        Object.keys(meta).length ? `meta:${JSON.stringify(meta)}` : null,
      ]
        .filter(Boolean)
        .join("\n") || null,
  };
}

async function insertImportHeader(
  supabase: SupabaseClient,
  options?: ImportRunOptions,
): Promise<{ id: ImportId }> {
  const legacy = await supabase
    .from("imports")
    .insert({
      source: options?.source ?? null,
      meta: (options?.meta ?? {}) as Record<string, unknown>,
    })
    .select("id")
    .single();

  if (!legacy.error && legacy.data?.id != null) {
    return { id: parseImportId(legacy.data.id) };
  }

  const alt = await supabase
    .from("imports")
    .insert(buildImportsInsertPayload(options))
    .select("id")
    .single();

  if (alt.error || alt.data?.id == null) {
    const msg =
      legacy.error?.message && alt.error?.message
        ? `legacy: ${legacy.error.message} | alt: ${alt.error.message}`
        : (alt.error ?? legacy.error)?.message ?? "unknown";
    throw new Error(`imports insert: ${msg}`);
  }

  return { id: parseImportId(alt.data.id) };
}

/**
 * Vytvoří řádek v `imports`, pak pro každý produkt:
 * projde `classifyImportProduct` → offers_raw nebo offers_quarantine + quarantine_reason.
 */
export async function runImportBatch(
  products: ImportProduct[],
  options?: ImportRunOptions,
  supabase: SupabaseClient = getSupabase(),
): Promise<ImportBatchResult> {
  const imp = await insertImportHeader(supabase, options);
  const importId = imp.id;
  let insertedRaw = 0;
  let insertedQuarantine = 0;

  for (const product of products) {
    const decision = classifyImportProduct(product);

    if (decision.ok) {
      const price = parseImportPrice(product.price_total);
      if (price === null) {
        throw new Error("Interní chyba: cena po classify.");
      }
      const row = buildOffersRawInsertRow(
        product as Record<string, unknown>,
        { importId, priceTotal: price },
      );

      const { error } = await supabase.from("offers_raw").insert(row);

      if (error) {
        throw new Error(
          `offers_raw insert: ${error.message}. Zkontroluj sloupce v tabulce vs. odeslaná data.`,
        );
      }
      insertedRaw += 1;
    } else {
      await insertQuarantine(
        supabase,
        importId,
        decision.quarantine_reason,
        product as object,
      );
      insertedQuarantine += 1;
    }
  }

  // Opt-in, read-only batch preview. Never create identities from unverified imports.
  let seoIdentityPreview: ImportBatchResult["seoIdentityPreview"];
  if (process.env.SETRIK_SEO_IDENTITY_PREVIEW === "true") {
    seoIdentityPreview = { existing: 0, review: 0, unavailable: false };
    try {
      const { data, error } = await supabase.from("offers_raw")
        .select("id,store_products(product_id,is_active,products(id,is_active))")
        .eq("import_id", importId).limit(1001);
      if (error || !data || data.length !== insertedRaw || data.length > 1000) throw new Error("SEO preview incomplete");
      for (const raw of data) {
        const row = raw as unknown as { store_products: { product_id: string; is_active: boolean; products: { id: string; is_active: boolean } | null } | null };
        const mapping = row.store_products;
        const confirmed = mapping?.is_active && mapping.products?.is_active && mapping.product_id === mapping.products.id ? [mapping.product_id] : [];
        const decision = decideSeoIdentity({ confirmedProductIds: confirmed, possibleProductIds: [], identityKey: null, completeIdentity: false, noveltyVerified: false });
        if (decision.kind === "existing") seoIdentityPreview.existing++;
        else seoIdentityPreview.review++;
      }
    } catch {
      seoIdentityPreview = { existing: 0, review: 0, unavailable: true };
    }
  }
  return {
    importId,
    insertedRaw,
    insertedQuarantine,
    ...(seoIdentityPreview ? { seoIdentityPreview } : {}),
  };
}
