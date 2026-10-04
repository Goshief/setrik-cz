export type LeafletDeliveryRow = {
  id: string;
  storage_bucket: string | null;
  storage_path: string | null;
  cover_storage_path: string | null;
  source_url: string | null;
  valid_from: string | null;
  valid_to: string | null;
};

type LeafletReader = {
  rpc: (fn: string, args: { target: string }) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
      };
    };
  };
};

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function day(value: unknown): string | null {
  const raw = text(value);
  return raw ? raw.slice(0, 10) : null;
}

function rowFromUnknown(value: unknown): LeafletDeliveryRow | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const id = text(item.id);
  if (!id) return null;
  return {
    id,
    storage_bucket: text(item.storage_bucket),
    storage_path: text(item.storage_path),
    cover_storage_path: text(item.cover_storage_path),
    source_url: text(item.source_url),
    valid_from: day(item.valid_from),
    valid_to: day(item.valid_to),
  };
}

export async function loadLeafletDocumentForDelivery(admin: unknown, id: string): Promise<LeafletDeliveryRow | null> {
  const reader = admin as LeafletReader;
  const rpc = await reader.rpc("admin_get_leaflet_document", { target: id });
  if (!rpc.error) {
    const rows = Array.isArray(rpc.data) ? rpc.data : rpc.data ? [rpc.data] : [];
    return rowFromUnknown(rows[0]);
  }

  const fallback = await reader
    .from("leaflet_documents")
    .select("id,storage_bucket,storage_path,cover_storage_path,source_url,valid_from,valid_to")
    .eq("id", id)
    .maybeSingle();
  if (fallback.error) return null;
  return rowFromUnknown(fallback.data);
}
