import { cookies } from "next/headers";
import type { OfferRow } from "@/lib/offerDisplay";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerUserSafe, shouldTreatAsGuest } from "@/lib/supabase/authServer";
import { SHOPPING_LIST_COOKIE_KEY } from "@/lib/shoppingListStorage";
import { WATCHLIST_COOKIE_KEY } from "@/lib/watchlistStorage";
import type { HomepageClickHistory, HomepageSignalProfile } from "@/lib/homepageRelevance";
import {
  buildSessionMemorySnapshot,
  buildViewerKey,
  CART_SESSION_COOKIE,
  HOMEPAGE_VIEWER_COOKIE,
  resolveAnonymousSessionId,
  SESSION_MEMORY_TTL_SECONDS,
  type SessionMemorySnapshot,
} from "@/lib/sessionMemoryService";
import {
  buildStorePreferenceProfile,
  mergeStorePreferenceSignals,
  type StorePreferenceProfile,
  type StorePreferenceSignal,
} from "@/lib/storePreferenceEngine";

export { HOMEPAGE_VIEWER_COOKIE } from "@/lib/sessionMemoryService";

export type HomepagePersona = "guest" | "logged_in" | "cart_user" | "watchlist_user";

export type HomepageViewerSignals = {
  persona: HomepagePersona;
  userId: string | null;
  viewerKey: string | null;
  anonymousSessionId: string;
  sessionMemoryVersion: number;
  sessionMemoryTtlSeconds: number;
  sessionMemoryResetReason: "new" | "invalid" | null;
  sessionMemorySnapshot: SessionMemorySnapshot;
  watchlistProductKeys: string[];
  watchlistProfiles: HomepageSignalProfile[];
  cartQueries: string[];
  cartItemCount: number;
  cartSignalFresh: boolean;
  watchlistCount: number;
  preferredStoreId: string | null;
  preferredStoreSource: "cookie" | "planner_affinity" | "click_affinity" | "store_affinity" | "none";
  storePreferenceProfile?: StorePreferenceProfile;
  timezone: string;
  todayLocalYmd: string;
  clickHistory: HomepageClickHistory;
};

type RuntimeEventRow = {
  entity_key: string | null;
  event_type: string | null;
  payload: Record<string, unknown> | null;
  happened_at?: string | null;
};

type CartItemRow = {
  raw_query: string | null;
  created_at: string | null;
};

function parseCookieArray(value: string | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u017f]+/gi, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

function toLocalYmd(date: Date, timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((part) => part.type === "year")?.value;
    const m = parts.find((part) => part.type === "month")?.value;
    const d = parts.find((part) => part.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // ignore formatter issues and fallback to UTC
  }
  return date.toISOString().slice(0, 10);
}

function resolveTimezone(cookieValue: string | null | undefined): string {
  const candidate = typeof cookieValue === "string" ? cookieValue.trim() : "";
  if (!candidate) return "Europe/Prague";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return "Europe/Prague";
  }
}

function isRecentTimestamp(value: string | null | undefined, maxAgeHours: number): boolean {
  if (!value) return false;
  const ts = new Date(value).getTime();
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= maxAgeHours * 60 * 60 * 1000;
}

function dominantValue(values: string[]): string | null {
  if (values.length === 0) return null;
  const counts = new Map<string, number>();
  for (const value of values) {
    const normalized = value.trim().toLowerCase();
    if (!normalized) continue;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0], "cs");
  });
  return sorted[0]?.[0] ?? null;
}

function runtimeEventToStoreSignal(row: RuntimeEventRow): StorePreferenceSignal | null {
  const payload = row.payload ?? {};
  const storeId =
    typeof payload.store_id === "string" || typeof payload.store_id === "number"
      ? payload.store_id
      : null;
  if (!storeId) return null;
  const runtimeType = typeof payload.runtime_event_type === "string" ? payload.runtime_event_type : row.event_type;
  const type =
    runtimeType === "offer_clicked" || runtimeType === "click" || runtimeType === "cta_click"
      ? "click"
      : runtimeType === "add_to_cart"
        ? "add_to_cart"
        : runtimeType === "watchlist_add"
          ? "watchlist_save"
          : runtimeType === "export"
            ? "export"
            : null;
  if (!type) return null;
  return {
    storeId,
    type,
    happenedAt: row.happened_at ?? new Date().toISOString(),
    source: typeof payload.source === "string" ? payload.source : null,
    offerId: typeof payload.offer_id === "string" ? payload.offer_id : row.entity_key,
    sponsored: payload.sponsored === true || payload.badge_source === "runtime_sponsored",
  };
}

function emptyClickHistory(viewerKey: string | null): HomepageClickHistory {
  return {
    viewerKey,
    clickedOfferIds: [],
    clickedCategories: [],
    clickedBrands: [],
    clickedStores: [],
    clickedTerms: [],
    eventCount: 0,
  };
}

async function loadWatchlistProfiles(productKeys: string[]): Promise<HomepageSignalProfile[]> {
  if (productKeys.length === 0) return [];

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("offers_visible")
      .select("id, category, subcategory, brand, store_id, normalized_name, extracted_name")
      .in("id", productKeys.slice(0, 24));

    if (error) return [];

    return ((data ?? []) as OfferRow[]).map((row) => ({
      offerId: String(row.id),
      category: row.category ?? null,
      subcategory: row.subcategory ?? null,
      brand: row.brand ?? null,
      storeId: row.store_id != null ? String(row.store_id) : null,
      terms: tokenize(
        [row.normalized_name, row.extracted_name, row.brand, row.category, row.subcategory]
          .filter(Boolean)
          .join(" "),
      ),
    }));
  } catch {
    return [];
  }
}

async function loadClickHistory(viewerKey: string | null): Promise<HomepageClickHistory> {
  if (!viewerKey) return emptyClickHistory(null);

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("editorial_runtime_events")
      .select("entity_key, event_type, payload")
      .in("event_type", ["click", "cta_click"])
      .eq("payload->>viewer_key", viewerKey)
      .gte("happened_at", new Date(Date.now() - SESSION_MEMORY_TTL_SECONDS * 1000).toISOString())
      .order("happened_at", { ascending: false })
      .limit(240);

    if (error) return emptyClickHistory(viewerKey);

    const rows = (data ?? []) as RuntimeEventRow[];

    const clickedOfferIds = new Set<string>();
    const clickedCategories = new Set<string>();
    const clickedBrands = new Set<string>();
    const clickedStores = new Set<string>();
    const clickedTerms = new Set<string>();

    rows.forEach((row) => {
      const payload = row.payload ?? {};
      const offerId =
        typeof payload.offer_id === "string"
          ? payload.offer_id
          : typeof row.entity_key === "string"
            ? row.entity_key
            : null;
      if (offerId) clickedOfferIds.add(offerId);
      if (typeof payload.category === "string" && payload.category.trim()) {
        clickedCategories.add(payload.category.trim());
      }
      if (typeof payload.brand === "string" && payload.brand.trim()) {
        clickedBrands.add(payload.brand.trim());
      }
      if (typeof payload.store_id === "string" && payload.store_id.trim()) {
        clickedStores.add(payload.store_id.trim());
      }
      const termSource = [
        typeof payload.name === "string" ? payload.name : "",
        typeof payload.category === "string" ? payload.category : "",
        typeof payload.subcategory === "string" ? payload.subcategory : "",
        typeof payload.brand === "string" ? payload.brand : "",
      ]
        .filter(Boolean)
        .join(" ");
      tokenize(termSource).forEach((term) => clickedTerms.add(term));
    });

    return {
      viewerKey,
      clickedOfferIds: [...clickedOfferIds],
      clickedCategories: [...clickedCategories],
      clickedBrands: [...clickedBrands],
      clickedStores: [...clickedStores],
      clickedTerms: [...clickedTerms],
      eventCount: rows.length,
    };
  } catch {
    return emptyClickHistory(viewerKey);
  }
}

async function loadStorePreferenceSignals(viewerKey: string | null): Promise<StorePreferenceSignal[]> {
  if (!viewerKey) return [];
  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("editorial_runtime_events")
      .select("entity_key, event_type, payload, happened_at")
      .eq("payload->>viewer_key", viewerKey)
      // Two recent session-memory windows are enough for store affinity and avoid
      // scanning roughly six months of JSON-filtered runtime events on every load.
      .gte("happened_at", new Date(Date.now() - SESSION_MEMORY_TTL_SECONDS * 1000 * 2).toISOString())
      .order("happened_at", { ascending: false })
      .limit(240);
    if (error) return [];
    return ((data ?? []) as RuntimeEventRow[])
      .map(runtimeEventToStoreSignal)
      .filter((signal): signal is StorePreferenceSignal => signal != null);
  } catch {
    return [];
  }
}

export async function loadHomepageViewerSignals(): Promise<HomepageViewerSignals> {
  const cookieStore = await cookies();
  const cartSessionId = cookieStore.get(CART_SESSION_COOKIE)?.value ?? null;
  const resolvedSession = resolveAnonymousSessionId(cookieStore.get(HOMEPAGE_VIEWER_COOKIE)?.value);
  const viewerCookie = resolvedSession.sessionId;
  const preferredStoreCookie = cookieStore.get("setrik_preferred_store")?.value ?? null;
  const storePreferenceResetCookie = cookieStore.get("setrik_store_preference_reset")?.value ?? null;
  const timezone = resolveTimezone(cookieStore.get("setrik_tz")?.value ?? null);
  const todayLocalYmd = toLocalYmd(new Date(), timezone);
  const watchlistCookieIds = parseCookieArray(
    cookieStore.get(WATCHLIST_COOKIE_KEY)?.value,
  );
  const shoppingListCookieHints = parseCookieArray(
    cookieStore.get(SHOPPING_LIST_COOKIE_KEY)?.value,
  );

  let watchlistProductKeys: string[] = [];
  let cartQueries: string[] = [];
  let cartItemCreatedAts: string[] = [];
  let cartSignalFromCookie = false;
  const plannerStoreAffinity: string[] = [];
  let persona: HomepagePersona = "guest";
  let userId: string | null = null;

  try {
    const supabase = await createServerSupabaseClient();
    const { user, errorMessage } = await getServerUserSafe(supabase, 1800);

    if (user) {
      userId = user.id;
      persona = "logged_in";

      try {
        const admin = getSupabaseAdmin();
        const { data: watchlistRows, error: watchlistError } = await admin
          .from("user_watchlist")
          .select("product_key")
          .eq("user_id", user.id)
          .limit(60);

        if (!watchlistError) {
          watchlistProductKeys = (watchlistRows ?? [])
            .map((row) => String(row.product_key ?? "").trim())
            .filter(Boolean);
        }
      } catch {
        // preserve guest/cookie behavior on transient backend errors
      }
    } else if (!shouldTreatAsGuest(errorMessage)) {
      // Keep anonymous cookie path available during backend timeouts.
    }
  } catch {
    // Keep anonymous cookie path available during backend timeouts.
  }

  if (watchlistProductKeys.length === 0 && watchlistCookieIds.length > 0) {
    watchlistProductKeys = watchlistCookieIds.slice(0, 60);
  }
  if (watchlistProductKeys.length > 0) persona = "watchlist_user";

  if (cartSessionId) {
    try {
      const admin = getSupabaseAdmin();
      const { data: cartRows, error: cartError } = await admin
        .from("shopping_list_items")
        .select("raw_query,created_at")
        .eq("session_id", cartSessionId)
        .order("created_at", { ascending: false })
        .limit(40);
      if (!cartError) {
        cartQueries = (cartRows ?? [])
          .map((row) => String((row as CartItemRow).raw_query ?? "").trim())
          .filter(Boolean);
        cartItemCreatedAts = (cartRows ?? [])
          .map((row) => (row as CartItemRow).created_at)
          .filter((value): value is string => typeof value === "string");
      }
    } catch {
      // preserve cookie fallback
    }
  }

  if (cartQueries.length === 0 && shoppingListCookieHints.length > 0) {
    cartQueries = shoppingListCookieHints.slice(0, 40);
    cartSignalFromCookie = true;
  }
  if (cartQueries.length > 0) persona = "cart_user";

  const watchlistProfiles = await loadWatchlistProfiles(watchlistProductKeys);
  const viewerKey = buildViewerKey({
    userId,
    anonymousSessionId: viewerCookie,
  });
  const clickHistory = await loadClickHistory(viewerKey);
  const storeSignals = await loadStorePreferenceSignals(viewerKey);
  const storePreferenceProfile = buildStorePreferenceProfile(storeSignals);
  const explicitReset = storePreferenceResetCookie === "1";
  const preferredStoreDecision = mergeStorePreferenceSignals({
    explicitStoreId: preferredStoreCookie,
    explicitReset,
    plannerStoreIds: plannerStoreAffinity,
    clickStoreIds: clickHistory.clickedStores,
    storePreferenceProfile,
  });
  const cartSignalFresh =
    cartSignalFromCookie ||
    cartItemCreatedAts.some((createdAt) => isRecentTimestamp(createdAt, 72));
  const sessionMemorySnapshot = buildSessionMemorySnapshot({
    viewerKey,
    cartQueries,
    watchlistProductKeys,
    clickedOfferIds: clickHistory.clickedOfferIds,
    preferredStoreId: preferredStoreDecision.storeId,
  });

  return {
    persona,
    userId,
    viewerKey,
    anonymousSessionId: viewerCookie,
    sessionMemoryVersion: sessionMemorySnapshot.version,
    sessionMemoryTtlSeconds: SESSION_MEMORY_TTL_SECONDS,
    sessionMemoryResetReason: resolvedSession.resetReason,
    sessionMemorySnapshot,
    watchlistProductKeys,
    watchlistProfiles,
    cartQueries,
    cartItemCount: cartQueries.length,
    cartSignalFresh,
    watchlistCount: watchlistProductKeys.length,
    preferredStoreId: preferredStoreDecision.storeId,
    preferredStoreSource: preferredStoreDecision.source,
    storePreferenceProfile,
    timezone,
    todayLocalYmd,
    clickHistory,
  };
}
