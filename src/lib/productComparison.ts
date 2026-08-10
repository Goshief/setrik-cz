import { normalizeProductNameForMatch } from "@/domain/offers/normalizeName";

export type ProductComparisonRelation =
  | "EXACT"
  | "FAMILY"
  | "SUBCATEGORY"
  | "CATEGORY"
  | "SIMILAR"
  | "NONE";

export type ProductComparisonLayer =
  | "exact_product"
  | "product_family_key"
  | "sub_category"
  | "category"
  | "ai_similarity";

export type ProductComparable = {
  id?: string | number | null;
  store_id?: string | number | null;
  duplicate_candidate_key?: string | null;
  product_family_key?: string | null;
  comparable_group_key?: string | null;
  category?: string | null;
  category_canonical?: string | null;
  subcategory?: string | null;
  subcategory_canonical?: string | null;
  unit_base?: string | null;
  normalized_name?: string | null;
  extracted_name?: string | null;
  editorial_matching_key?: string | null;
  brand?: string | null;
  brand_canonical?: string | null;
};

export type ProductComparisonResult = {
  relationType: ProductComparisonRelation;
  precedence: number;
  similarityScore: number;
  aiSimilarityScore: number;
  layers: ProductComparisonLayer[];
  factors: {
    exactProduct: boolean;
    familyMatch: boolean;
    subcategoryMatch: boolean;
    categoryMatch: boolean;
    aiSimilarity: number;
    categoryMismatchBlocksFuzzy: boolean;
  };
  explanation: string[];
};

function nonEmpty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizedText(value: unknown): string | null {
  const text = nonEmpty(value);
  if (!text) return null;
  return normalizeProductNameForMatch(text);
}

function tokenSet(value: string): Set<string> {
  return new Set(
    value
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 2),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  if (union <= 0) return 0;
  return intersection / union;
}

function relationToPrecedence(relation: ProductComparisonRelation): number {
  if (relation === "EXACT") return 100;
  if (relation === "FAMILY") return 80;
  if (relation === "SUBCATEGORY") return 60;
  if (relation === "CATEGORY") return 40;
  if (relation === "SIMILAR") return 20;
  return 0;
}

function relationToBaseScore(relation: ProductComparisonRelation): number {
  if (relation === "EXACT") return 1;
  if (relation === "FAMILY") return 0.92;
  if (relation === "SUBCATEGORY") return 0.78;
  if (relation === "CATEGORY") return 0.62;
  if (relation === "SIMILAR") return 0.48;
  return 0;
}

function getCategory(value: ProductComparable): string | null {
  return normalizedText(value.category_canonical) ?? normalizedText(value.category);
}

function getSubcategory(value: ProductComparable): string | null {
  return normalizedText(value.subcategory_canonical) ?? normalizedText(value.subcategory);
}

function getName(value: ProductComparable): string {
  return (
    normalizedText(value.editorial_matching_key) ??
    normalizedText(value.normalized_name) ??
    normalizedText(value.extracted_name) ??
    ""
  );
}

export function compareProducts(
  left: ProductComparable,
  right: ProductComparable,
): ProductComparisonResult {
  const layers: ProductComparisonLayer[] = [];
  const explanation: string[] = [];

  const leftId = String(left.id ?? "").trim();
  const rightId = String(right.id ?? "").trim();
  const leftStore = String(left.store_id ?? "").trim().toLowerCase();
  const rightStore = String(right.store_id ?? "").trim().toLowerCase();

  const leftDuplicate = normalizedText(left.duplicate_candidate_key);
  const rightDuplicate = normalizedText(right.duplicate_candidate_key);
  const leftFamily = normalizedText(left.product_family_key);
  const rightFamily = normalizedText(right.product_family_key);
  const leftComparable = normalizedText(left.comparable_group_key);
  const rightComparable = normalizedText(right.comparable_group_key);
  const leftSubcategory = getSubcategory(left);
  const rightSubcategory = getSubcategory(right);
  const leftCategory = getCategory(left);
  const rightCategory = getCategory(right);
  const leftUnitBase = normalizedText(left.unit_base);
  const rightUnitBase = normalizedText(right.unit_base);

  const leftName = getName(left);
  const rightName = getName(right);
  const aiSimilarity = jaccard(tokenSet(leftName), tokenSet(rightName));

  const exactById = leftId !== "" && rightId !== "" && leftId === rightId;
  const exactByDuplicateKey =
    leftDuplicate != null &&
    rightDuplicate != null &&
    leftDuplicate === rightDuplicate &&
    leftStore !== "" &&
    rightStore !== "" &&
    leftStore === rightStore;
  const exactProduct = exactById || exactByDuplicateKey;

  const familyMatch =
    !exactProduct &&
    leftFamily != null &&
    rightFamily != null &&
    leftFamily === rightFamily;

  const subcategoryMatch =
    !exactProduct &&
    !familyMatch &&
    leftSubcategory != null &&
    rightSubcategory != null &&
    leftSubcategory === rightSubcategory;

  const categoryMatch =
    !exactProduct &&
    !familyMatch &&
    !subcategoryMatch &&
    leftCategory != null &&
    rightCategory != null &&
    leftCategory === rightCategory;

  const categoryMismatchBlocksFuzzy =
    !exactProduct &&
    !familyMatch &&
    leftCategory != null &&
    rightCategory != null &&
    leftCategory !== rightCategory;

  const unitMismatchBlocksFuzzy =
    !exactProduct &&
    !familyMatch &&
    leftUnitBase != null &&
    rightUnitBase != null &&
    leftUnitBase !== rightUnitBase;

  const comparableGroupSignal =
    leftComparable != null &&
    rightComparable != null &&
    leftComparable === rightComparable;

  let relationType: ProductComparisonRelation = "NONE";

  if (exactProduct) {
    relationType = "EXACT";
    layers.push("exact_product");
    explanation.push(exactById ? "same_id" : "same_duplicate_candidate_key_and_store");
  } else if (familyMatch || comparableGroupSignal) {
    relationType = "FAMILY";
    layers.push("product_family_key");
    explanation.push(
      familyMatch
        ? "same_product_family_key"
        : "same_comparable_group_key_without_exact_identity",
    );
  } else if (subcategoryMatch) {
    relationType = "SUBCATEGORY";
    layers.push("sub_category");
    explanation.push("same_subcategory");
  } else if (categoryMatch) {
    relationType = "CATEGORY";
    layers.push("category");
    explanation.push("same_category");
  } else if (!categoryMismatchBlocksFuzzy && !unitMismatchBlocksFuzzy && aiSimilarity >= 0.72) {
    relationType = "SIMILAR";
    layers.push("ai_similarity");
    explanation.push("ai_name_similarity_threshold_met");
  } else {
    relationType = "NONE";
    if (categoryMismatchBlocksFuzzy) explanation.push("category_mismatch_blocks_fuzzy_similarity");
    if (unitMismatchBlocksFuzzy) explanation.push("unit_base_mismatch_blocks_fuzzy_similarity");
    if (!categoryMismatchBlocksFuzzy && !unitMismatchBlocksFuzzy) {
      explanation.push("no_structural_match_and_ai_below_threshold");
    }
  }

  if (!layers.includes("ai_similarity") && aiSimilarity > 0) {
    explanation.push(`ai_similarity_observed_${aiSimilarity.toFixed(3)}`);
  }

  const precedence = relationToPrecedence(relationType);
  const similarityScore = Math.min(
    1,
    Math.max(
      0,
      relationToBaseScore(relationType) + (relationType === "SIMILAR" ? aiSimilarity * 0.45 : aiSimilarity * 0.08),
    ),
  );

  return {
    relationType,
    precedence,
    similarityScore,
    aiSimilarityScore: aiSimilarity,
    layers,
    factors: {
      exactProduct,
      familyMatch: familyMatch || comparableGroupSignal,
      subcategoryMatch,
      categoryMatch,
      aiSimilarity,
      categoryMismatchBlocksFuzzy,
    },
    explanation,
  };
}

