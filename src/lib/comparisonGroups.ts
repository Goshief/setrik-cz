import { createServerSupabaseClient } from "@/lib/supabase/server";

export type ComparisonGroupPolicy = {
  groupKey: string;
  isSafeForSubstitution: boolean;
  reviewStatus: "auto" | "review" | "approved" | "rejected";
  isActive: boolean;
};

export function canUseComparisonGroupForSubstitution(
  group: ComparisonGroupPolicy | null | undefined,
): boolean {
  return Boolean(
    group?.isActive &&
      group.isSafeForSubstitution &&
      (group.reviewStatus === "auto" || group.reviewStatus === "approved"),
  );
}

export async function fetchComparisonGroupPolicy(
  groupKey: string,
): Promise<ComparisonGroupPolicy | null> {
  const normalizedKey = groupKey.trim();
  if (!normalizedKey) return null;

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("comparison_groups")
      .select("group_key,is_safe_for_substitution,review_status,is_active")
      .eq("group_key", normalizedKey)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as Record<string, unknown>;
    const reviewStatus = String(row.review_status ?? "review");
    if (
      reviewStatus !== "auto" &&
      reviewStatus !== "review" &&
      reviewStatus !== "approved" &&
      reviewStatus !== "rejected"
    ) {
      return null;
    }

    return {
      groupKey: String(row.group_key ?? normalizedKey),
      isSafeForSubstitution: row.is_safe_for_substitution === true,
      reviewStatus,
      isActive: row.is_active === true,
    };
  } catch {
    return null;
  }
}
