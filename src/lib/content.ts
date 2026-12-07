import { cache } from "react";
import { unstable_cache, revalidateTag } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  CONTENT_DEFINITIONS,
  getContentDefinition,
  getDefaultContentValue,
} from "@/lib/contentRegistry";
import {
  ContentConflictError,
  ContentValidationError,
  validateContentWrite,
} from "@/lib/cmsValidation";

export type ContentEntryRecord = {
  content_key: string;
  default_value: string;
  draft_value: string | null;
  admin_override_value: string | null;
  approved_value: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string[] | null;
  search_keywords: string[] | null;
  updated_at: string | null;
  published_at: string | null;
};

export type ResolvedContentEntry = {
  contentKey: string;
  value: string;
  defaultValue: string;
  draftValue: string | null;
  source: "draft" | "override" | "approved" | "fallback";
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  searchKeywords: string[];
  updatedAt: string | null;
  publishedAt: string | null;
  hasDraft: boolean;
};

export type ContentAuditEntry = {
  id: string;
  content_key: string;
  action: string;
  actor_email: string | null;
  previous_value: string | null;
  next_value: string | null;
  created_at: string;
};

export type ContentResolveBundle = {
  entries: Record<string, ResolvedContentEntry>;
  /** True when DB load failed — callers must not treat this as intentional empty CMS. */
  unavailable: boolean;
  errorMessage: string | null;
};

const CONTENT_KEY_SET = new Set(CONTENT_DEFINITIONS.map((item) => item.key));
const CMS_CONTENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim() !== "");
}

type ContentStoreSnapshot = {
  map: Map<string, ContentEntryRecord>;
  unavailable: boolean;
  errorMessage: string | null;
};

// Share unchanged CMS reads across requests. Only successful reads are cached.
async function fetchContentRows(requested: string[]): Promise<ContentEntryRecord[]> {
    const { data, error } = await getSupabaseAdmin()
      .from("content_entries")
      .select(
        "content_key, default_value, draft_value, admin_override_value, approved_value, seo_title, seo_description, seo_keywords, search_keywords, updated_at, published_at",
      )
      .in("content_key", requested);
    if (error) throw new Error(error.message);
    return (data ?? []) as ContentEntryRecord[];
}

const getPersistentContentRows = unstable_cache(
  fetchContentRows,
  ["setrik-cms-content-v2"],
  { tags: ["setrik-cms-content"], revalidate: 24 * 60 * 60 },
);

const contentMemory = new Map<string, { expires: number; rows: Promise<ContentEntryRecord[]> }>();
function getCachedContentRows(keys: string[]): Promise<ContentEntryRecord[]> {
  const key = JSON.stringify(keys);
  const existing = contentMemory.get(key);
  if (existing && existing.expires > Date.now()) return existing.rows;
  if (contentMemory.size >= 64) contentMemory.clear();
  const rows = getPersistentContentRows(keys).catch(error => {
    if (contentMemory.get(key)?.rows === rows) contentMemory.delete(key);
    throw error;
  });
  contentMemory.set(key, { expires: Date.now() + CMS_CONTENT_CACHE_TTL_MS, rows });
  return rows;
}

const readContentEntries = cache(async (canonicalKeys: string, preview: boolean): Promise<ContentStoreSnapshot> => {
  const requested = JSON.parse(canonicalKeys) as string[];
  if (requested.length === 0) {
    return { map: new Map(), unavailable: false, errorMessage: null };
  }
  try {
    const rows = preview ? await fetchContentRows(requested) : await getCachedContentRows(requested);
    return {
      map: new Map(rows.map((row) => [row.content_key, row])),
      unavailable: false,
      errorMessage: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Supabase unavailable";
    console.warn("[content] Supabase unavailable:", error);
    return { map: new Map(), unavailable: true, errorMessage: message };
  }
});

function buildResolvedEntry(
  contentKey: string,
  row: ContentEntryRecord | undefined,
  options?: { preview?: boolean },
): ResolvedContentEntry {
  const definition = getContentDefinition(contentKey);
  const defaultValue = row?.default_value ?? definition?.defaultValue ?? contentKey;
  const draftValue = row?.draft_value ?? null;
  const overrideValue = row?.admin_override_value ?? null;
  const approvedValue = row?.approved_value ?? null;
  const previewDraft =
    Boolean(options?.preview) && draftValue != null && draftValue !== "";

  const value = previewDraft
    ? draftValue!
    : overrideValue != null && overrideValue !== ""
      ? overrideValue
      : approvedValue != null && approvedValue !== ""
        ? approvedValue
        : defaultValue;

  const source: ResolvedContentEntry["source"] = previewDraft
    ? "draft"
    : overrideValue != null && overrideValue !== ""
      ? "override"
      : approvedValue != null && approvedValue !== ""
        ? "approved"
        : "fallback";

  return {
    contentKey,
    value,
    defaultValue,
    draftValue,
    source,
    seoTitle: row?.seo_title ?? definition?.seoTitle ?? null,
    seoDescription: row?.seo_description ?? definition?.seoDescription ?? null,
    seoKeywords:
      row?.seo_keywords != null && Array.isArray(row.seo_keywords)
        ? row.seo_keywords
        : definition?.seoKeywords ?? [],
    searchKeywords:
      row?.search_keywords != null && Array.isArray(row.search_keywords)
        ? row.search_keywords
        : definition?.searchKeywords ?? [],
    updatedAt: row?.updated_at ?? null,
    publishedAt: row?.published_at ?? null,
    hasDraft: draftValue != null && draftValue !== "",
  };
}

export async function resolveContentEntriesWithStatus(
  keys: string[],
  options?: { preview?: boolean },
): Promise<ContentResolveBundle> {
  // React cache compares arguments by identity. Canonical primitive keys deduplicate identical reads during one render.
  const snapshot = await readContentEntries(JSON.stringify([...new Set(keys.filter(Boolean))].sort()), Boolean(options?.preview));
  const entries: Record<string, ResolvedContentEntry> = {};

  for (const contentKey of keys) {
    entries[contentKey] = buildResolvedEntry(
      contentKey,
      snapshot.map.get(contentKey),
      options,
    );
  }

  return {
    entries,
    unavailable: snapshot.unavailable,
    errorMessage: snapshot.errorMessage,
  };
}

export async function resolveContentEntries(
  keys: string[],
  options?: { preview?: boolean },
): Promise<Record<string, ResolvedContentEntry>> {
  const bundle = await resolveContentEntriesWithStatus(keys, options);
  return bundle.entries;
}

export async function resolveContentValue(
  contentKey: string,
  options?: { preview?: boolean },
): Promise<ResolvedContentEntry> {
  const result = await resolveContentEntries([contentKey], options);
  return (
    result[contentKey] ?? {
      contentKey,
      value: getDefaultContentValue(contentKey),
      defaultValue: getDefaultContentValue(contentKey),
      draftValue: null,
      source: "fallback",
      seoTitle: getContentDefinition(contentKey)?.seoTitle ?? null,
      seoDescription: getContentDefinition(contentKey)?.seoDescription ?? null,
      seoKeywords: getContentDefinition(contentKey)?.seoKeywords ?? [],
      searchKeywords: getContentDefinition(contentKey)?.searchKeywords ?? [],
      updatedAt: null,
      publishedAt: null,
      hasDraft: false,
    }
  );
}

export async function listContentRegistryEntries(
  options?: { preview?: boolean },
): Promise<{ entries: ResolvedContentEntry[]; unavailable: boolean; errorMessage: string | null }> {
  const keys = [...CONTENT_KEY_SET];
  const bundle = await resolveContentEntriesWithStatus(keys, options);
  return {
    entries: keys.map((key) => bundle.entries[key]!),
    unavailable: bundle.unavailable,
    errorMessage: bundle.errorMessage,
  };
}

async function fetchContentRow(contentKey: string): Promise<ContentEntryRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("content_entries")
    .select(
      "content_key, default_value, draft_value, admin_override_value, approved_value, seo_title, seo_description, seo_keywords, search_keywords, updated_at, published_at",
    )
    .eq("content_key", contentKey)
    .maybeSingle();

  if (error) {
    throw new Error(`content_entries read failed: ${error.message}`);
  }
  return (data as ContentEntryRecord | null) ?? null;
}

function assertConcurrency(expectedUpdatedAt: string | null | undefined, current: string | null) {
  if (expectedUpdatedAt === undefined) return;
  const expected = expectedUpdatedAt ?? null;
  const actual = current ?? null;
  if (expected !== actual) {
    throw new ContentConflictError();
  }
}

export async function upsertContentEntry(params: {
  contentKey: string;
  action: "draft" | "override" | "publish";
  value: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  expectedUpdatedAt?: string | null;
}): Promise<{ updatedAt: string }> {
  const { value } = validateContentWrite({
    contentKey: params.contentKey,
    action: params.action,
    value: params.value,
  });

  const supabase = getSupabaseAdmin();
  const definition = getContentDefinition(params.contentKey);
  const existingRow = await fetchContentRow(params.contentKey);
  assertConcurrency(params.expectedUpdatedAt, existingRow?.updated_at ?? null);

  const existing = await resolveContentValue(params.contentKey);
  const updatedAt = new Date().toISOString();

  const payload: Record<string, unknown> = {
    content_key: params.contentKey,
    default_value: definition?.defaultValue ?? existing.defaultValue,
    updated_at: updatedAt,
    updated_by: params.actorUserId ?? null,
  };

  if (params.action === "draft") {
    payload.draft_value = value;
  } else if (params.action === "override") {
    payload.admin_override_value = value;
    payload.draft_value = null;
  } else {
    payload.approved_value = value;
    payload.draft_value = null;
    payload.published_at = updatedAt;
    payload.published_by = params.actorUserId ?? null;
  }

  const { error } = await supabase
    .from("content_entries")
    .upsert(payload, { onConflict: "content_key" });

  if (error) {
    throw new Error(`content_entries upsert failed: ${error.message}`);
  }

  // Publishing, drafts and overrides must not keep serving the previous CMS snapshot.
  contentMemory.clear();
  revalidateTag("setrik-cms-content", { expire: 0 });

  const previousValue =
    params.action === "draft"
      ? existing.draftValue
      : params.action === "override"
        ? existing.value
        : existing.value;

  const auditInsert = await supabase.from("content_entry_audit").insert({
    content_key: params.contentKey,
    action: params.action,
    actor_user_id: params.actorUserId ?? null,
    actor_email: params.actorEmail ?? null,
    previous_value: previousValue,
    next_value: value,
    payload: {
      source_before: existing.source,
      default_value: existing.defaultValue,
      expected_updated_at: params.expectedUpdatedAt ?? null,
    },
  });

  if (auditInsert.error) {
    throw new Error(`content_entry_audit insert failed: ${auditInsert.error.message}`);
  }

  return { updatedAt };
}

export async function setContentSeo(params: {
  contentKey: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string[];
  searchKeywords?: string[];
  actorUserId?: string | null;
  actorEmail?: string | null;
  expectedUpdatedAt?: string | null;
}): Promise<{ updatedAt: string }> {
  validateContentWrite({
    contentKey: params.contentKey,
    action: "seo",
    seoTitle: params.seoTitle,
    seoDescription: params.seoDescription,
  });

  const supabase = getSupabaseAdmin();
  const existingRow = await fetchContentRow(params.contentKey);
  assertConcurrency(params.expectedUpdatedAt, existingRow?.updated_at ?? null);

  const definition = getContentDefinition(params.contentKey);
  const updatedAt = new Date().toISOString();
  const payload = {
    content_key: params.contentKey,
    default_value: definition?.defaultValue ?? getDefaultContentValue(params.contentKey),
    seo_title: params.seoTitle ?? null,
    seo_description: params.seoDescription ?? null,
    seo_keywords: params.seoKeywords ?? [],
    search_keywords: params.searchKeywords ?? [],
    updated_at: updatedAt,
    updated_by: params.actorUserId ?? null,
  };

  const { error } = await supabase
    .from("content_entries")
    .upsert(payload, { onConflict: "content_key" });

  if (error) {
    throw new Error(`content_entries seo upsert failed: ${error.message}`);
  }

  contentMemory.clear();
  revalidateTag("setrik-cms-content", { expire: 0 });

  const auditInsert = await supabase.from("content_entry_audit").insert({
    content_key: params.contentKey,
    action: "seo",
    actor_user_id: params.actorUserId ?? null,
    actor_email: params.actorEmail ?? null,
    previous_value: null,
    next_value: null,
    payload: {
      seo_title: params.seoTitle ?? null,
      seo_description: params.seoDescription ?? null,
      seo_keywords: params.seoKeywords ?? [],
      search_keywords: params.searchKeywords ?? [],
    },
  });

  if (auditInsert.error) {
    throw new Error(`content_entry_audit seo insert failed: ${auditInsert.error.message}`);
  }

  return { updatedAt };
}

export function normalizeContentKeywordInput(value: unknown): string[] {
  if (Array.isArray(value)) return toStringArray(value);
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function listContentHistory(
  contentKey: string,
  limit = 20,
): Promise<ContentAuditEntry[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("content_entry_audit")
    .select("id, content_key, action, actor_email, previous_value, next_value, created_at")
    .eq("content_key", contentKey)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`content_entry_audit history failed: ${error.message}`);
  }

  return (data ?? []) as ContentAuditEntry[];
}

export function diffContentValues(previousValue: string | null, nextValue: string | null) {
  return {
    previousValue: previousValue ?? "",
    nextValue: nextValue ?? "",
    changed: (previousValue ?? "") !== (nextValue ?? ""),
  };
}

export async function rollbackContentEntry(params: {
  contentKey: string;
  auditId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  expectedUpdatedAt?: string | null;
}): Promise<{ restoredValue: string; updatedAt: string }> {
  validateContentWrite({ contentKey: params.contentKey, action: "rollback" });

  const history = await listContentHistory(params.contentKey, 50);
  const target =
    (params.auditId
      ? history.find((entry) => entry.id === params.auditId)
      : history.find((entry) => entry.action === "publish" || entry.action === "override")) ??
    null;

  if (!target) {
    throw new ContentValidationError({
      auditId: "Nebyl nalezen cíl pro návrat změny.",
    });
  }

  const restoredValue = target.previous_value ?? target.next_value ?? "";
  const result = await upsertContentEntry({
    contentKey: params.contentKey,
    action: "publish",
    value: restoredValue,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
    expectedUpdatedAt: params.expectedUpdatedAt,
  });

  return { restoredValue, updatedAt: result.updatedAt };
}

export { ContentValidationError, ContentConflictError };
