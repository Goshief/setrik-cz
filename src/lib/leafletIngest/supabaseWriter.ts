import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertSupabaseServiceRoleJwt } from "@/lib/supabaseAdmin";
import {
  getSupabaseServiceRoleKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";
import type { ExistingLeafletLookup, LeafletDocumentRow, LeafletStorageWriter } from "./types";
import { LEAFLET_STORAGE_BUCKET } from "./types";

export function createServiceRoleClient(): SupabaseClient {
  const url = getSupabaseUrlFromEnv();
  const key = getSupabaseServiceRoleKeyFromEnv();
  if (!url || !key) {
    throw new Error(
      "Leaflet ingest requires SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  assertSupabaseServiceRoleJwt(key);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createSupabaseLeafletLookup(
  client: SupabaseClient,
): ExistingLeafletLookup {
  return {
    async findExisting(input) {
      let query = client
        .from("leaflet_documents")
        .select("id")
        .eq("retailer_id", input.retailerId)
        .eq("internal_leaflet_key", input.internalLeafletKey)
        .limit(1);
      if (input.validFrom) query = query.eq("valid_from", input.validFrom);
      else query = query.is("valid_from", null);
      if (input.validTo) query = query.eq("valid_to", input.validTo);
      else query = query.is("valid_to", null);
      const { data, error } = await query.maybeSingle();
      if (error) throw new Error(`leaflet_documents lookup failed: ${error.message}`);
      return data?.id ? { id: String(data.id) } : null;
    },
  };
}

export function createSupabaseLeafletWriter(
  client: SupabaseClient,
): LeafletStorageWriter {
  return {
    async upload({ bucket, path, bytes, contentType }) {
      const { error } = await client.storage.from(bucket).upload(path, bytes, {
        contentType,
        upsert: true,
      });
      if (error && !/already exists|duplicate|resource already/i.test(error.message)) {
        throw new Error(`storage upload failed: ${error.message}`);
      }
    },
    async insertDocument(row: LeafletDocumentRow) {
      const payload = {
        retailer_id: row.retailer_id,
        source_url: row.source_url,
        internal_leaflet_key: row.internal_leaflet_key,
        valid_from: row.valid_from,
        valid_to: row.valid_to,
        storage_bucket: row.storage_bucket ?? LEAFLET_STORAGE_BUCKET,
        storage_path: row.storage_path,
        page_count: row.page_count,
        filename: row.filename,
        processing_status: row.processing_status,
      };
      const inserted = await client
        .from("leaflet_documents")
        .insert(payload)
        .select("id")
        .single();
      if (!inserted.error && inserted.data?.id) {
        return { id: String(inserted.data.id) };
      }

      const lookup = await client
        .from("leaflet_documents")
        .select("id")
        .eq("retailer_id", row.retailer_id)
        .eq("internal_leaflet_key", row.internal_leaflet_key)
        .limit(1)
        .maybeSingle();
      if (lookup.data?.id) {
        await client
          .from("leaflet_documents")
          .update(payload)
          .eq("id", lookup.data.id);
        return { id: String(lookup.data.id) };
      }
      throw new Error(
        `leaflet_documents insert failed: ${inserted.error?.message ?? "unknown"}`,
      );
    },
  };
}
