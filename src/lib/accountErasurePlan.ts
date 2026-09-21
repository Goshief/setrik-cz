/**
 * Explicit manifest for a future account-erasure rollout. Never treat guest
 * session IDs as owned merely because they arrived in a request/cookie.
 *
 * This is the known, direct-account subset only: retention exemptions,
 * server logs, backups and guest session provenance remain release blockers.
 */
export type ErasureStep = Readonly<{
  table: string;
  column: "user_id" | "viewer_key" | "owner_id";
  value: "uuid" | "userViewerKey";
}>;

export const ACCOUNT_ERASURE_STEPS: readonly ErasureStep[] = [
  // Events must go before watchlist_dedup_keys because its event FK is NO ACTION.
  { table: "watchlist_alert_deliveries", column: "user_id", value: "uuid" },
  { table: "watchlist_alert_events", column: "user_id", value: "uuid" },
  { table: "watchlist_dedup_keys", column: "user_id", value: "uuid" },
  { table: "watchlist_items", column: "user_id", value: "uuid" },
  { table: "watchlist_user_preferences", column: "user_id", value: "uuid" },
  { table: "user_watchlist", column: "user_id", value: "uuid" },
  { table: "store_signal_events", column: "user_id", value: "uuid" },
  { table: "store_signal_events", column: "viewer_key", value: "userViewerKey" },
  { table: "store_preference_overrides", column: "user_id", value: "uuid" },
  { table: "store_affinity_merge_audit", column: "user_id", value: "uuid" },
  { table: "user_store_affinity", column: "user_id", value: "uuid" },
  { table: "feed_impression_events", column: "viewer_key", value: "userViewerKey" },
  { table: "feed_conversion_events", column: "viewer_key", value: "userViewerKey" },
  { table: "editorial_runtime_events", column: "viewer_key", value: "userViewerKey" },
  { table: "homepage_explanation_traces", column: "viewer_key", value: "userViewerKey" },
] as const;

export const ACCOUNT_ERASURE_EXCLUSIONS: readonly string[] = [
  "Guest session IDs without a provable user-to-session link",
  "Carts and shopping_list_items identified only by an anonymous session",
  "Cart snapshots require verified owner_type=user AND owner_id=user UUID scoping",
  "Store affinity merge audit links guest sessions but does not prove exclusive ownership or consent to erase guest data",
  "Security and administrative audit trails pending approved retention policy",
  "Supabase and Cloudflare logs, backups, and third-party retention",
  "Browser storage on other devices",
  "Rows referenced inside arbitrary JSON payloads pending schema review",
];

export function resolveErasureValue(step: ErasureStep, userId: string): string {
  return step.value === "uuid" ? userId : `user:${userId}`;
}

/** A deletion API must never advertise *complete* account erasure while these remain. */
export function isFullErasureReady(): boolean {
  return ACCOUNT_ERASURE_EXCLUSIONS.length === 0;
}
