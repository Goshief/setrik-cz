import { buildOfferPriceSourceOfTruth } from "@/domain/offers/priceSourceOfTruth";
import { normalizeProductNameForMatch } from "@/domain/offers/normalizeName";
import type { CartItem } from "@/lib/cart";
import { getDisplayTitle } from "@/lib/displayTitle";
import type { OfferRow } from "@/lib/offerDisplay";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { assertSponsoredCannotAffectTruth } from "@/lib/homepage/sponsored/sponsoredIntegrity";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";

export const BASKET_COMPLETION_VERSION = "bod47-ai-basket-completion-v1";

export type BasketMealContext =
  | "sandwich"
  | "pasta_dinner"
  | "breakfast"
  | "snack"
  | "generic";

export type BasketCompletionTarget = {
  key: string;
  label: string;
  keywords: string[];
  negativeKeywords?: string[];
  contexts: BasketMealContext[];
  baseRelevance: number;
  reason: string;
  ruleId: string;
};

export type BasketCompletionRecommendation = {
  offer: OfferRow;
  target: BasketCompletionTarget;
  mealContext: BasketMealContext;
  relevanceScore: number;
  rankScore: number;
  effectivePrice: number;
  discountPercent: number | null;
  urgencyState: string;
  reason: string;
  explanation: string[];
  version: string;
};

export type BasketCompletionContext = {
  sessionId?: string | null;
  preferredStoreIds?: Array<string | number>;
  todayYmd?: string;
  limit?: number;
};

type BasketSignal = {
  normalizedQueries: string[];
  tokens: Set<string>;
  contexts: BasketMealContext[];
  targets: BasketCompletionTarget[];
};

const TARGETS: BasketCompletionTarget[] = [
  {
    key: "butter",
    label: "Maslo",
    keywords: ["maslo", "pomazankove maslo", "rama"],
    contexts: ["sandwich", "breakfast"],
    baseRelevance: 96,
    reason: "Doplni pecivo a syr v kosiku.",
    ruleId: "basket_rule_bread_cheese_butter",
  },
  {
    key: "ketchup",
    label: "Kecup",
    keywords: ["kecup", "kečup", "rajcatova omacka"],
    contexts: ["sandwich", "snack"],
    baseRelevance: 78,
    reason: "Hodi se k toastum nebo rychle svacine.",
    ruleId: "basket_rule_toast_ketchup",
  },
  {
    key: "cucumber",
    label: "Okurky",
    keywords: ["okurka", "okurky", "sterilovane okurky", "kysela okurka"],
    contexts: ["sandwich", "snack"],
    baseRelevance: 74,
    reason: "Doplni slanou svacinu a sendvice.",
    ruleId: "basket_rule_sandwich_pickles",
  },
  {
    key: "toast_cheese",
    label: "Toastovy syr",
    keywords: ["toastovy syr", "toastovy platky", "syr platky", "eidam platky"],
    contexts: ["sandwich"],
    baseRelevance: 82,
    reason: "Alternativa k syrum do toastu.",
    ruleId: "basket_rule_toast_cheese",
  },
  {
    key: "pasta_cheese",
    label: "Syr k testovinam",
    keywords: ["parmazan", "grana", "strouhany syr", "syr"],
    negativeKeywords: ["eidam platky", "toastovy"],
    contexts: ["pasta_dinner"],
    baseRelevance: 88,
    reason: "Doplni testoviny s rajcaty.",
    ruleId: "basket_rule_pasta_tomato_cheese",
  },
  {
    key: "meat",
    label: "Maso",
    keywords: ["mlete maso", "kureci", "hovezi", "veprove", "maso"],
    contexts: ["pasta_dinner"],
    baseRelevance: 82,
    reason: "Doplni zaklad vecere z testovin a rajcat.",
    ruleId: "basket_rule_pasta_tomato_meat",
  },
  {
    key: "basil",
    label: "Bazalka",
    keywords: ["bazalka", "bylinky"],
    contexts: ["pasta_dinner"],
    baseRelevance: 62,
    reason: "Dochuti testoviny s rajcaty.",
    ruleId: "basket_rule_pasta_tomato_basil",
  },
  {
    key: "cereal",
    label: "Cerealie",
    keywords: ["cerealie", "musli", "vločky", "ovesne vlocky"],
    contexts: ["breakfast"],
    baseRelevance: 68,
    reason: "Doplni mlecny snidanovy kosik.",
    ruleId: "basket_rule_milk_breakfast_cereal",
  },
];

function normalized(value: unknown): string {
  const text = String(value ?? "").trim();
  return text ? normalizeProductNameForMatch(text) : "";
}

function hasAny(tokens: Set<string>, words: string[]): boolean {
  return words.some((word) => {
    const norm = normalized(word);
    return tokens.has(norm) || [...tokens].some((token) => token.includes(norm) || norm.includes(token));
  });
}

function queryCorpus(items: Array<Pick<CartItem, "raw_query"> | string>): string[] {
  return items
    .map((item) => normalized(typeof item === "string" ? item : item.raw_query))
    .filter(Boolean);
}

function tokenize(values: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const value of values) {
    for (const token of value.split(/\s+/)) {
      if (token.length >= 2) tokens.add(token);
    }
    if (value) tokens.add(value);
  }
  return tokens;
}

function basketAlreadyContains(target: BasketCompletionTarget, signal: BasketSignal): boolean {
  return signal.normalizedQueries.some((query) =>
    target.keywords.some((keyword) => {
      const norm = normalized(keyword);
      return query.includes(norm) || norm.includes(query);
    }),
  );
}

function inferContexts(tokens: Set<string>): BasketMealContext[] {
  const contexts: BasketMealContext[] = [];
  const hasBread = hasAny(tokens, ["chleb", "toast", "pecivo", "rohlik", "bageta"]);
  const hasCheese = hasAny(tokens, ["syr", "eidam", "gouda", "platky"]);
  const hasHam = hasAny(tokens, ["sunka", "šunka", "salám", "salam"]);
  const hasPasta = hasAny(tokens, ["testoviny", "spagety", "penne", "fusilli"]);
  const hasTomato = hasAny(tokens, ["rajcata", "rajce", "passata", "protlak", "rajcatova"]);
  const hasMilk = hasAny(tokens, ["mleko", "jogurt", "tvaroh"]);

  if (hasBread && (hasCheese || hasHam)) contexts.push("sandwich");
  if (hasPasta && hasTomato) contexts.push("pasta_dinner");
  if (hasMilk || (hasBread && !hasHam)) contexts.push("breakfast");
  if (hasBread || hasCheese || hasHam) contexts.push("snack");
  if (contexts.length === 0) contexts.push("generic");
  return [...new Set(contexts)];
}

export function inferBasketCompletionSignal(items: Array<Pick<CartItem, "raw_query"> | string>): BasketSignal {
  const normalizedQueries = queryCorpus(items);
  const tokens = tokenize(normalizedQueries);
  const contexts = inferContexts(tokens);
  const targets = TARGETS.filter((target) =>
    target.contexts.some((context) => contexts.includes(context)) &&
    !basketAlreadyContains(target, { normalizedQueries, tokens, contexts, targets: [] }),
  );
  return { normalizedQueries, tokens, contexts, targets };
}

function offerCorpus(offer: OfferRow): string {
  return normalized(
    [
      getDisplayTitle(offer),
      offer.normalized_name,
      offer.extracted_name,
      offer.brand,
      offer.category,
      offer.subcategory,
    ].filter(Boolean).join(" "),
  );
}

function targetMatchScore(target: BasketCompletionTarget, offer: OfferRow): number {
  const corpus = offerCorpus(offer);
  if (!corpus) return 0;
  if (target.negativeKeywords?.some((keyword) => corpus.includes(normalized(keyword)))) return 0;
  let best = 0;
  for (const keyword of target.keywords) {
    const norm = normalized(keyword);
    if (!norm) continue;
    if (corpus.includes(norm)) best = Math.max(best, 1);
    else {
      const parts = norm.split(/\s+/).filter(Boolean);
      const overlap = parts.filter((part) => corpus.includes(part)).length;
      best = Math.max(best, parts.length > 0 ? overlap / parts.length : 0);
    }
  }
  return best;
}

function isDuplicateBasketItem(offer: OfferRow, signal: BasketSignal): boolean {
  const corpus = offerCorpus(offer);
  return signal.normalizedQueries.some((query) => {
    if (!query || query.length < 3) return false;
    return corpus.includes(query) || query.includes(corpus);
  });
}

function priceValueComponent(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  return Math.max(0, Math.min(16, 16 - price / 35));
}

export function completeBasketRecommendations(
  items: Array<Pick<CartItem, "raw_query"> | string>,
  offers: OfferRow[],
  context: BasketCompletionContext = {},
): BasketCompletionRecommendation[] {
  assertSponsoredCannotAffectTruth({ path: "completeBasketRecommendations" });
  const limit = Math.min(Math.max(context.limit ?? 8, 1), 24);
  const signal = inferBasketCompletionSignal(items);
  if (signal.normalizedQueries.length === 0 || signal.targets.length === 0) return [];

  const preferredStores = new Set((context.preferredStoreIds ?? []).map((value) => String(value)));
  const bestByTarget = new Map<string, BasketCompletionRecommendation>();

  for (const offer of offers) {
    if (isDuplicateBasketItem(offer, signal)) continue;
    if (detectPriceAnomaly(offer).publicBlocked) continue;
    const priceTruth = buildOfferPriceSourceOfTruth(offer);
    if (priceTruth.effectivePrice == null || priceTruth.effectivePrice <= 0) continue;

    for (const target of signal.targets) {
      const match = targetMatchScore(target, offer);
      if (match < 0.72) continue;
      const mealContext =
        target.contexts.find((candidate) => signal.contexts.includes(candidate)) ?? null;
      if (mealContext == null || mealContext === "generic") continue;
      const urgency = resolvePromotionExpiry(offer, { todayYmd: context.todayYmd });
      if (urgency.state === "expired") continue;
      const relevanceScore = Math.round(target.baseRelevance * match);
      const discountBoost =
        priceTruth.discountPercent != null ? Math.min(18, priceTruth.discountPercent * 0.32) : 0;
      const urgencyBoost = urgency.scoreComponent * 0.5;
      const preferredStoreBoost = preferredStores.has(String(offer.store_id)) ? 7 : 0;
      const rankScore =
        relevanceScore +
        priceValueComponent(priceTruth.effectivePrice) +
        discountBoost +
        urgencyBoost +
        preferredStoreBoost;
      const recommendation: BasketCompletionRecommendation = {
        offer: {
          ...offer,
          basket_completion_context: mealContext,
          basket_completion_relevance_score: relevanceScore,
          basket_completion_reason: target.reason,
          basket_completion_rule_id: target.ruleId,
        },
        target,
        mealContext,
        relevanceScore,
        rankScore: Number(rankScore.toFixed(3)),
        effectivePrice: priceTruth.effectivePrice,
        discountPercent: priceTruth.discountPercent,
        urgencyState: urgency.state,
        reason: target.reason,
        explanation: [
          `context:${mealContext}`,
          `target:${target.key}`,
          `rule:${target.ruleId}`,
          `relevance:${relevanceScore}`,
          `price:${priceTruth.effectivePrice}`,
          urgency.rankExplanation ?? "urgency_none",
          "truth_rank_no_sponsored_boost",
        ],
        version: BASKET_COMPLETION_VERSION,
      };
      const existing = bestByTarget.get(target.key);
      if (
        !existing ||
        recommendation.rankScore > existing.rankScore ||
        (recommendation.rankScore === existing.rankScore && String(offer.id).localeCompare(String(existing.offer.id), "cs-CZ") < 0)
      ) {
        bestByTarget.set(target.key, recommendation);
      }
    }
  }

  return [...bestByTarget.values()]
    .sort((left, right) => {
      if (left.rankScore !== right.rankScore) return right.rankScore - left.rankScore;
      if (left.relevanceScore !== right.relevanceScore) return right.relevanceScore - left.relevanceScore;
      return String(left.offer.id).localeCompare(String(right.offer.id), "cs-CZ");
    })
    .slice(0, limit);
}

