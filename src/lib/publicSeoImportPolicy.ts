export type IdentityDecision =
  | { kind: "existing"; productId: string }
  | { kind: "new"; identityKey: string }
  | { kind: "review" };

export type IdentityEvidence = {
  confirmedProductIds: readonly string[];
  possibleProductIds: readonly string[];
  identityKey: string | null;
  completeIdentity: boolean;
  noveltyVerified: boolean;
};

export function decideSeoIdentity(evidence: IdentityEvidence): IdentityDecision {
  const confirmed = [...new Set(evidence.confirmedProductIds)];
  const possible = [...new Set(evidence.possibleProductIds)];
  if (confirmed.length === 1 && possible.every(id => id === confirmed[0])) {
    return { kind: "existing", productId: confirmed[0] };
  }
  if (confirmed.length === 0 && possible.length === 0 && evidence.completeIdentity &&
      evidence.noveltyVerified && evidence.identityKey?.trim()) {
    return { kind: "new", identityKey: evidence.identityKey };
  }
  return { kind: "review" };
}
