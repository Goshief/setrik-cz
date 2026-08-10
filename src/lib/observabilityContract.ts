/**
 * BOD 81 — Observability contract (Setrik).
 *
 * Jednotná pojmenovací konvence pro metriky / strukturované logy, které jdou agregovat
 * v APM/log sinku (prefix `[SETRIK_OBS]` — viz `runtimeObservability.ts`).
 *
 * Owner: platform / backend (údržba kontraktu při nových signálech).
 * Pozn.: samotné alerting thresholdy žijí v monitoring nástroji; zde jsou dokumentované návrhy.
 */

export const SETRIK_OBSERVABILITY_CONTRACT_VERSION = "bod81-v1";

/** Canonical metric / event names (snake_case, produktová sémantika). */
export const PRODUCT_HEALTH_METRICS = {
  /** Homepage loader outcome — dimenze `outcome`: primary_ok | primary_fallback | empty_failure */
  HOMEPAGE_FEED_OUTCOME: "setrik.product.homepage_feed_outcome",
  /** CSV export dokončen — dimenze `degraded`, `reason_code`, `row_count` */
  EXPORT_JOB_OUTCOME: "setrik.product.export_job_outcome",
  /** BOD 83 — publikace canonical domain eventu (`canonical_event`, `duplicate_publication_suppressed`) */
  CANONICAL_DOMAIN_EVENT_PUBLISHED: "setrik.domain.canonical_domain_event_published",
} as const;

/** Společné dimenze napříč signály (hodnoty stringifikujte). */
export const OBSERVABILITY_DIMENSIONS = {
  ROUTE: "route",
  SURFACE: "surface",
  OUTCOME: "outcome",
  DEGRADED: "degraded",
  REASON_CODE: "reason_code",
  FALLBACK_REASON_CLASS: "fallback_reason_class",
  SNAPSHOT_ID: "snapshot_id",
  FEED_SNAPSHOT_ID: "feed_snapshot_id",
  PERSONALIZED_RANKING: "personalized_ranking",
  CANDIDATE_COUNT: "candidate_count",
  ROW_COUNT: "row_count",
  RANKING_MODE: "ranking_mode",
} as const;

/** Návrhy alertů (implementace = pravidla v Datadog/Vercel/Grafana). */
export const OBSERVABILITY_ALERT_GUIDANCE = [
  {
    id: "homepage_fallback_rate",
    metric: PRODUCT_HEALTH_METRICS.HOMEPAGE_FEED_OUTCOME,
    filter: "outcome=primary_fallback",
    suggestion: "Warn pokud podíl primary_fallback > 10 % rolling 10 min na produkci.",
  },
  {
    id: "homepage_empty_failure",
    metric: PRODUCT_HEALTH_METRICS.HOMEPAGE_FEED_OUTCOME,
    filter: "outcome=empty_failure",
    suggestion: "Page immediately — platná data nedostupná ani přes fallback.",
  },
  {
    id: "export_degraded",
    metric: PRODUCT_HEALTH_METRICS.EXPORT_JOB_OUTCOME,
    filter: "degraded=true",
    suggestion: "Track rate of degraded exports vs homepage fallback (korelace s FALLBACK_FEED_ACTIVATED v audit).",
  },
] as const;
