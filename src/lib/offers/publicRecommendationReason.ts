/** Veřejné UI — filtruje interní ranking / pipeline copy z karet nabídek. */
const BLOCKED_PATTERNS: RegExp[] = [
  /\bBOD\b/i,
  /session\s*memory/i,
  /silny\s+objektivni\s+signal/i,
  /nabidka\s+ma\s+silny/i,
  /ranking_factors/i,
  /published\s+bod/i,
  /first\s+bodfull/i,
  /OFFER_FILTERING_DIAGNOSTICS/i,
];

export function sanitizePublicRecommendationReason(
  text: string | null | undefined,
): string | null {
  const trimmed = typeof text === "string" ? text.trim() : "";
  if (!trimmed) return null;
  if (BLOCKED_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return null;
  }
  return trimmed;
}
