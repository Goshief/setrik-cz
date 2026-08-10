import type { OfferRow } from "@/lib/offerDisplay";
import type { OfferImageOverrideRow } from "@/lib/offerImageOverrides";
import { resolveOfferImageDecision } from "@/lib/offerImageDecision";

export type AdminOfferImageStatus = "missing" | "suspicious" | "ok" | "manual";

function isPlaceholderUrl(url: string | null): boolean {
  if (!url) return false;
  return /placehold\.co\//i.test(url) || /[?&]text=placeholder\b/i.test(url);
}

export function classifyAdminOfferImageStatus(
  offer: OfferRow,
  appliedOverride: OfferImageOverrideRow | null | undefined,
): AdminOfferImageStatus {
  if (appliedOverride) return "manual";

  const decision = resolveOfferImageDecision(offer);
  const hidden = offer.editorial_hide_image === true;

  if (hidden || !decision.primaryUrl) {
    return "missing";
  }

  if (isPlaceholderUrl(decision.primaryUrl)) {
    return "suspicious";
  }

  const src = decision.source;
  if (
    src === "category_placeholder" ||
    src === "name_fallback" ||
    src === "suggested_key" ||
    src === "shadow_fallback"
  ) {
    return "suspicious";
  }

  if (src === "ai_candidate_key") {
    const c = decision.aiConfidence ?? decision.audit.imageMatchConfidence ?? 0;
    if (c < 0.92) return "suspicious";
  }

  if (decision.isAiMatched) {
    const c = decision.aiConfidence ?? 0;
    if (c < 0.92) return "suspicious";
  }

  return "ok";
}
