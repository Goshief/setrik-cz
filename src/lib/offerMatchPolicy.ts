import type { OfferRow } from "@/lib/offerDisplay";
import {
  hasSameComparablePackage,
  hasSameProductIdentity,
} from "@/lib/offerDetailContext";
import { resolveComparableUnitBaseAndQty } from "@/lib/comparableUnitPrice";

export type OfferMatchMode = "exact" | "comparable" | "substitute";

export type OfferMatchPolicy = {
  mode: OfferMatchMode;
  allowDifferentBrand: boolean;
  allowDifferentPackage: boolean;
};

export type OfferMatchKind =
  | "same-offer"
  | "exact"
  | "comparable"
  | "substitute"
  | "none";

export const STRICT_OFFER_MATCH_POLICY: OfferMatchPolicy = {
  mode: "exact",
  allowDifferentBrand: false,
  allowDifferentPackage: false,
};

export const COMPARABLE_OFFER_MATCH_POLICY: OfferMatchPolicy = {
  mode: "comparable",
  allowDifferentBrand: false,
  allowDifferentPackage: false,
};

export function normalizeOfferMatchPolicy(
  value?: Partial<OfferMatchPolicy> | null,
): OfferMatchPolicy {
  const mode: OfferMatchMode =
    value?.mode === "exact" ||
    value?.mode === "comparable" ||
    value?.mode === "substitute"
      ? value.mode
      : "comparable";
  const substitutionsEnabled = mode === "substitute";
  return {
    mode,
    allowDifferentBrand:
      substitutionsEnabled && value?.allowDifferentBrand === true,
    allowDifferentPackage:
      substitutionsEnabled && value?.allowDifferentPackage === true,
  };
}

function normalized(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase("cs-CZ")
    .replace(/\s+/g, " ");
}

function sameKnownValue(left: unknown, right: unknown): boolean {
  const a = normalized(left);
  const b = normalized(right);
  return a !== "" && b !== "" && a === b;
}

function sameBrand(reference: OfferRow, candidate: OfferRow): boolean {
  const referenceBrand = normalized(reference.brand);
  const candidateBrand = normalized(candidate.brand);
  if (!referenceBrand && !candidateBrand) return true;
  return referenceBrand !== "" && referenceBrand === candidateBrand;
}

function hasCompatiblePhysicalUnit(
  reference: OfferRow,
  candidate: OfferRow,
): boolean {
  const referenceUnit = resolveComparableUnitBaseAndQty(reference);
  const candidateUnit = resolveComparableUnitBaseAndQty(candidate);
  return (
    referenceUnit != null &&
    candidateUnit != null &&
    referenceUnit.base === candidateUnit.base
  );
}

function isSafeSubstitute(
  reference: OfferRow,
  candidate: OfferRow,
  policy: OfferMatchPolicy,
): boolean {
  if (
    !sameKnownValue(reference.comparable_group_key, candidate.comparable_group_key)
  ) {
    return false;
  }
  if (!sameKnownValue(reference.category, candidate.category)) return false;
  if (!policy.allowDifferentBrand && !sameBrand(reference, candidate)) {
    return false;
  }
  if (policy.allowDifferentPackage) {
    return hasCompatiblePhysicalUnit(reference, candidate);
  }
  return hasSameComparablePackage(reference, candidate);
}

export function classifyOfferMatch(
  reference: OfferRow,
  candidate: OfferRow,
  policy: OfferMatchPolicy,
): OfferMatchKind {
  if (String(reference.id) === String(candidate.id)) return "same-offer";

  const sameIdentity = hasSameProductIdentity(reference, candidate);
  const samePackage = hasSameComparablePackage(reference, candidate);
  const brandMatches = sameBrand(reference, candidate);

  if (sameIdentity && samePackage && brandMatches) return "exact";
  if (policy.mode === "exact") return "none";

  if (
    sameIdentity &&
    samePackage &&
    (brandMatches || policy.allowDifferentBrand)
  ) {
    return "comparable";
  }
  if (policy.mode !== "substitute") return "none";

  return isSafeSubstitute(reference, candidate, policy)
    ? "substitute"
    : "none";
}

export function offerMatchesPolicy(
  reference: OfferRow,
  candidate: OfferRow,
  policy: OfferMatchPolicy,
): boolean {
  const kind = classifyOfferMatch(reference, candidate, policy);
  return kind === "exact" || kind === "comparable" || kind === "substitute";
}
