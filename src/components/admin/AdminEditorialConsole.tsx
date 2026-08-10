"use client";

import { useEffect, useMemo, useState } from "react";
import type { ResolvedContentEntry, ContentAuditEntry } from "@/lib/content";
import type { OfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { ProductCard } from "@/components/prehled/ProductCard";
import type { ProductCardData } from "@/components/prehled/types";

export type ReviewQueueItem = {
  queue_item_id: string;
  queue_type: string;
  extracted_name: string | null;
  product_family_key: string | null;
  comparable_group_key?: string | null;
  detail: Record<string, unknown> | null;
};

type AdminSearchResult = {
  kind: string;
  label: string;
  detail: unknown;
};

type ProductAuditEntry = {
  id: string;
  entity_key: string;
  action: string;
  actor_email: string | null;
  previous_payload: Record<string, unknown> | null;
  next_payload: Record<string, unknown> | null;
  created_at: string;
};

type ProductDiff = {
  changed: boolean;
  changedFields: string[];
  previousPayload: Record<string, unknown>;
  nextPayload: Record<string, unknown>;
};

type MetricsPayload = {
  ok: boolean;
  rawCount?: number;
  publishedCount?: number;
  duplicateKeyGroups?: number;
  flaggedRecords?: number;
};

type Props = {
  contentEntries: ResolvedContentEntry[];
  products?: OfferPresentationModel[];
  reviewQueue: ReviewQueueItem[];
};

const EMPTY_PRODUCTS: OfferPresentationModel[] = [];
const STORE_OPTIONS = [
  { value: "", label: "Vsechny obchody" },
  { value: "albert", label: "Albert" },
  { value: "billa", label: "Billa" },
  { value: "dm", label: "dm drogerie" },
  { value: "globus", label: "Globus" },
  { value: "kaufland", label: "Kaufland" },
  { value: "lidl", label: "Lidl" },
  { value: "makro", label: "Makro" },
  { value: "penny", label: "PENNY" },
  { value: "rohlik", label: "Rohlik" },
  { value: "tesco", label: "Tesco" },
  { value: "tesco-express", label: "Tesco Express" },
  { value: "coop", label: "COOP" },
  { value: "jednota", label: "Jednota COOP" },
  { value: "kosik", label: "Kosik.cz" },
  { value: "itesco", label: "Tesco Online" },
] as const;
const DEFAULT_FEED_ITEM_COUNT = 12;
const MIN_FEED_ITEM_COUNT = 1;
const MAX_FEED_ITEM_COUNT = 100;
const FEED_ITEM_COUNT_STORAGE_KEY = "admin-editor-feed-item-count";

type ProductOption = {
  token: string;
  product: OfferPresentationModel;
};

function buildProductOptionToken(item: OfferPresentationModel, index: number): string {
  return `${item.entityKey ?? "no-entity"}::${item.id}::${index}`;
}

export function getQueueEntityKey(item: ReviewQueueItem): string | null {
  if (typeof item.product_family_key === "string" && item.product_family_key.trim()) {
    return item.product_family_key.trim();
  }
  if (typeof item.comparable_group_key === "string" && item.comparable_group_key.trim()) {
    return item.comparable_group_key.trim();
  }
  return null;
}

export function selectProductTokenFromQueueItem(
  productOptions: ProductOption[],
  item: ReviewQueueItem,
): string | null {
  const entityKey = getQueueEntityKey(item);
  if (!entityKey) return null;
  const match = productOptions.find(
    ({ product }) => product.entityKey === entityKey || product.id === item.queue_item_id,
  );
  return match?.token ?? null;
}

export function upsertPreviewProduct(
  previewProducts: OfferPresentationModel[],
  nextProduct: OfferPresentationModel,
): OfferPresentationModel[] {
  const filtered = previewProducts.filter(
    (item) =>
      item.id !== nextProduct.id &&
      (!item.entityKey || !nextProduct.entityKey || item.entityKey !== nextProduct.entityKey),
  );
  return [nextProduct, ...filtered];
}

function queueTypeLabel(queueType: string): string {
  if (queueType === "missing_image") return "Chybi obrazek";
  if (queueType === "low_confidence") return "Nizka jistota";
  if (queueType === "ai_enriched") return "AI obohaceni";
  if (queueType === "suspicious_price") return "Podezrela cena";
  if (queueType === "override_import_conflict") return "Konflikt importu";
  if (queueType === "matching_problem") return "Problem matchingu";
  return queueType;
}

function queueReason(detail: Record<string, unknown> | null): string | null {
  const reason = detail?.reason;
  return typeof reason === "string" && reason.trim() ? reason.trim() : null;
}

function parseNumberInput(value: string): number | null {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function clampFeedItemCount(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FEED_ITEM_COUNT;
  return Math.min(MAX_FEED_ITEM_COUNT, Math.max(MIN_FEED_ITEM_COUNT, Math.round(value)));
}

function sortProductsForEditor(products: OfferPresentationModel[]): OfferPresentationModel[] {
  return [...products].sort((a, b) => {
    const aRank = typeof a.manualRank === "number" ? a.manualRank : Number.POSITIVE_INFINITY;
    const bRank = typeof b.manualRank === "number" ? b.manualRank : Number.POSITIVE_INFINITY;
    if (aRank !== bRank) return aRank - bRank;
    if (Boolean(a.featured) !== Boolean(b.featured)) {
      return a.featured ? -1 : 1;
    }
    return a.title.localeCompare(b.title, "cs");
  });
}

export function getPersonaPreviewProducts(
  builderItems: OfferPresentationModel[],
  persona: "all" | "budget" | "family",
): OfferPresentationModel[] {
  if (persona === "budget") {
    return builderItems.filter((item) => (item.savings ?? 0) >= 10);
  }
  if (persona === "family") {
    return builderItems.filter((item) => {
      const title = item.title.toLowerCase();
      return title.includes("mleko") || title.includes("syr") || title.includes("pecivo");
    });
  }
  return builderItems;
}

function computeDiscountPercent(
  currentPrice: number | null,
  originalPrice: number | null,
): number | undefined {
  if (
    typeof currentPrice !== "number" ||
    !Number.isFinite(currentPrice) ||
    typeof originalPrice !== "number" ||
    !Number.isFinite(originalPrice) ||
    originalPrice <= currentPrice ||
    originalPrice <= 0
  ) {
    return undefined;
  }
  return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
}

function buildProductCardPreviewData(
  product: OfferPresentationModel,
  overrides?: Partial<ProductCardData>,
): ProductCardData {
  const currentPrice =
    typeof overrides?.currentPrice === "number"
      ? overrides.currentPrice
      : product.currentPrice ?? 0;
  const originalPrice =
    typeof overrides?.originalPrice === "number"
      ? overrides.originalPrice
      : product.originalPrice ?? currentPrice;
  const hasLoyaltyCard =
    typeof overrides?.hasLoyaltyCard === "boolean"
      ? overrides.hasLoyaltyCard
      : Boolean(product.hasCardPrice);
  const loyaltyPrice =
    typeof overrides?.loyaltyPrice === "number"
      ? overrides.loyaltyPrice
      : product.loyaltyPrice ?? null;

  return {
    id: product.id,
    name: overrides?.name ?? product.title,
    store: overrides?.store ?? product.store,
    imageUrl: overrides?.imageUrl ?? product.imageUrl,
    imageFallbackUrl: overrides?.imageFallbackUrl ?? null,
    currentPrice,
    originalPrice,
    hasSale:
      typeof overrides?.hasSale === "boolean"
        ? overrides.hasSale
        : originalPrice > currentPrice,
    primaryPriceLabel: overrides?.primaryPriceLabel ?? product.priceLabel,
    afterSalePrice: overrides?.afterSalePrice ?? product.salePrice ?? null,
    showAfterSaleLine: overrides?.showAfterSaleLine ?? false,
    loyaltyPrice,
    hasLoyaltyCard,
    showLoyaltyLine:
      typeof overrides?.showLoyaltyLine === "boolean"
        ? overrides.showLoyaltyLine
        : hasLoyaltyCard && typeof loyaltyPrice === "number" && loyaltyPrice !== currentPrice,
    validUntil: overrides?.validUntil ?? product.validToRaw ?? undefined,
    validFrom: overrides?.validFrom ?? product.validFromRaw ?? undefined,
    unitPriceValue: overrides?.unitPriceValue ?? product.unitPriceValue ?? null,
    unitPriceUnit: overrides?.unitPriceUnit ?? product.unitPriceUnit ?? null,
    status: overrides?.status ?? "buy",
    oftenDiscounted: overrides?.oftenDiscounted ?? false,
    saleSoon: overrides?.saleSoon ?? false,
    detailPath: overrides?.detailPath ?? product.detailHref,
    promoBadge: overrides?.promoBadge ?? product.promoBadge,
    promoHint: overrides?.promoHint ?? product.cardHint,
    recommendationReason: overrides?.recommendationReason ?? product.whyShown ?? undefined,
    discountPercent:
      overrides?.discountPercent ??
      computeDiscountPercent(currentPrice, originalPrice),
    priceExplainShort: overrides?.priceExplainShort ?? product.whyShown ?? undefined,
    prehledSection: overrides?.prehledSection ?? "none",
    reviewStatus: overrides?.reviewStatus ?? null,
    matchingExplanation: overrides?.matchingExplanation ?? product.matchingExplanation ?? undefined,
    cardHint: overrides?.cardHint ?? product.cardHint,
    labels: overrides?.labels ?? product.labels,
    featured: overrides?.featured ?? product.featured ?? false,
    highlightColor: overrides?.highlightColor ?? product.highlightColor ?? null,
    relevanceTag: overrides?.relevanceTag ?? null,
  };
}

function actionButtonStyle(
  tone: "primary" | "secondary" | "danger",
): Record<string, string | number> {
  if (tone === "primary") {
    return {
      border: "1px solid #2563eb",
      background: "#2563eb",
      color: "#ffffff",
      borderRadius: "10px",
      padding: "10px 14px",
      fontWeight: 600,
      boxShadow: "0 10px 24px rgba(37, 99, 235, 0.18)",
    };
  }
  if (tone === "danger") {
    return {
      border: "1px solid #fecaca",
      background: "#fff1f2",
      color: "#b91c1c",
      borderRadius: "10px",
      padding: "10px 14px",
      fontWeight: 600,
    };
  }
  return {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    borderRadius: "10px",
    padding: "10px 14px",
    fontWeight: 600,
  };
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return (await response.json()) as T;
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    let message = text;
    try {
      const parsed = JSON.parse(text) as { error?: unknown };
      if (typeof parsed.error === "string" && parsed.error.trim()) {
        message = parsed.error;
      }
    } catch {
      // Keep original text body when response is not JSON.
    }
    throw new Error(message || "Request failed");
  }

  return response.json();
}

export function reorder<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [moved] = next.splice(from, 1);
  if (moved == null) return list;
  next.splice(to, 0, moved);
  return next;
}

export function AdminEditorialConsole({
  contentEntries,
  products = EMPTY_PRODUCTS,
  reviewQueue,
}: Props) {
  const [previewProducts, setPreviewProducts] = useState<OfferPresentationModel[]>(products);
  const [previewLoading, setPreviewLoading] = useState(products.length === 0);
  const productOptions = useMemo(
    () =>
      previewProducts.map((item, index) => ({
        token: buildProductOptionToken(item, index),
        product: item,
      })),
    [previewProducts],
  );

  const [selectedProductToken, setSelectedProductToken] = useState(
    productOptions[0]?.token ?? "",
  );
  const [contentKey, setContentKey] = useState(contentEntries[0]?.contentKey ?? "");
  const [contentValue, setContentValue] = useState(contentEntries[0]?.value ?? "");
  const [status, setStatus] = useState<string | null>(null);

  const [, setContentHistory] = useState<ContentAuditEntry[]>([]);
  const [contentDiff, setContentDiff] = useState<{ changed: boolean; previousValue: string; nextValue: string } | null>(null);

  const [productHistory, setProductHistory] = useState<ProductAuditEntry[]>([]);
  const [productDiff, setProductDiff] = useState<ProductDiff | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AdminSearchResult[]>([]);

  const [manualRank, setManualRank] = useState("10");
  const [featured, setFeatured] = useState(false);
  const [featuredPriority, setFeaturedPriority] = useState("50");
  const [featuredSlotType, setFeaturedSlotType] = useState("global");
  const [featuredPlacement, setFeaturedPlacement] = useState("homepage,prehled");
  const [sectionKey, setSectionKey] = useState("homepage-default");
  const [lockAi, setLockAi] = useState(true);
  const [lockedFields, setLockedFields] = useState("title,image_url,matching_key_override");
  const [productTitle, setProductTitle] = useState("");
  const [productStoreLabel, setProductStoreLabel] = useState("");
  const [productImageUrl, setProductImageUrl] = useState("");
  const [productAltText, setProductAltText] = useState("");
  const [currentPriceValue, setCurrentPriceValue] = useState("");
  const [originalPriceValue, setOriginalPriceValue] = useState("");
  const [unitPriceValue, setUnitPriceValue] = useState("");
  const [unitPriceUnit, setUnitPriceUnit] = useState("");
  const [hasLoyaltyCardPrice, setHasLoyaltyCardPrice] = useState(false);
  const [loyaltyPriceValue, setLoyaltyPriceValue] = useState("");
  const [packQuantity, setPackQuantity] = useState("");
  const [packUnit, setPackUnit] = useState("");
  const [packUnitQuantity, setPackUnitQuantity] = useState("");
  const [validFromValue, setValidFromValue] = useState("");
  const [validToValue, setValidToValue] = useState("");
  const [pricePrimaryLabel, setPricePrimaryLabel] = useState("");
  const [priceWithoutCardLabel, setPriceWithoutCardLabel] = useState("");
  const [imagePlaceholderLabel, setImagePlaceholderLabel] = useState("");
  const [validUntilShortTemplate, setValidUntilShortTemplate] = useState("");
  const [topLabel, setTopLabel] = useState("");
  const [featuredStoreId, setFeaturedStoreId] = useState("");
  const [featuredTargetCategory, setFeaturedTargetCategory] = useState("");
  const [featuredTargetSubcategory, setFeaturedTargetSubcategory] = useState("");
  const [featuredTargetSegment, setFeaturedTargetSegment] = useState("");
  const [featuredStartsAt, setFeaturedStartsAt] = useState("");
  const [featuredEndsAt, setFeaturedEndsAt] = useState("");
  const [featuredWindowLabel, setFeaturedWindowLabel] = useState("");
  const [highlightColorValue, setHighlightColorValue] = useState("#fde68a");
  const [feedItemCount, setFeedItemCount] = useState(DEFAULT_FEED_ITEM_COUNT);
  const [feedItemCountInput, setFeedItemCountInput] = useState(String(DEFAULT_FEED_ITEM_COUNT));

  const [builderItems, setBuilderItems] = useState<OfferPresentationModel[]>(() =>
    products.slice(0, DEFAULT_FEED_ITEM_COUNT),
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [persona, setPersona] = useState<"all" | "budget" | "family">("all");
  const [reviewFilter, setReviewFilter] = useState<"all" | "missing_image" | "low_confidence">("all");
  const [queueSearch, setQueueSearch] = useState("");

  const [conflicts, setConflicts] = useState<ReviewQueueItem[]>([]);
  const [reviewItems, setReviewItems] = useState<ReviewQueueItem[]>(
    reviewQueue.filter((item) => item.queue_type !== "override_import_conflict"),
  );
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);

  const runAction = (task: () => Promise<void>) => {
    void task().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Chyba: ${message}`);
    });
  };

  const product =
    productOptions.find((item) => item.token === selectedProductToken)?.product ??
    productOptions[0]?.product;
  const contentEntry = contentEntries.find((item) => item.contentKey === contentKey);

  async function refreshConflictQueue() {
    const rows = await getJson<ReviewQueueItem[]>(
      "/api/admin/editorial?queueType=override_import_conflict",
    );
    setConflicts(rows);
    return rows;
  }

  async function refreshReviewItems() {
    const rows = await getJson<ReviewQueueItem[]>("/api/admin/editorial");
    const nextReviewItems = rows.filter((item) => item.queue_type !== "override_import_conflict");
    setReviewItems(nextReviewItems);
    return nextReviewItems;
  }

  async function refreshEditorialQueues() {
    await Promise.all([refreshConflictQueue(), refreshReviewItems()]);
  }

  async function refreshPreview(limit = feedItemCount) {
    setPreviewLoading(true);
    try {
      const rows = await getJson<OfferPresentationModel[]>(
        `/api/admin/editorial-preview?limit=${clampFeedItemCount(limit)}`,
      );
      setPreviewProducts(sortProductsForEditor(rows));
      return rows;
    } finally {
      setPreviewLoading(false);
    }
  }

  async function openQueueItemInEditor(item: ReviewQueueItem) {
    const existingToken = selectProductTokenFromQueueItem(productOptions, item);
    if (existingToken) {
      setSelectedProductToken(existingToken);
      setStatus(
        `Produkt otevren v editoru: ${item.extracted_name ?? getQueueEntityKey(item) ?? item.queue_item_id}`,
      );
      return;
    }

    const search = new URLSearchParams();
    const entityKey = getQueueEntityKey(item);
    if (entityKey) search.set("entityKey", entityKey);
    search.set("queueItemId", item.queue_item_id);

    const previewItem = await getJson<OfferPresentationModel>(
      `/api/admin/editorial-preview?${search.toString()}`,
    );
    setPreviewProducts((current) =>
      sortProductsForEditor(upsertPreviewProduct(current, previewItem)),
    );
    setSelectedProductToken(buildProductOptionToken(previewItem, 0));
    setStatus(`Produkt otevren v editoru: ${previewItem.title}`);
  }

  function buildProductPayload() {
    return {
      title: productTitle.trim(),
      store_label: productStoreLabel.trim() || null,
      image_url: productImageUrl.trim() || null,
      alt_text: productAltText.trim() || null,
      current_price: parseNumberInput(currentPriceValue),
      original_price: parseNumberInput(originalPriceValue),
      unit_price_value: parseNumberInput(unitPriceValue),
      unit_price_unit: unitPriceUnit.trim() || null,
      has_loyalty_card_price: hasLoyaltyCardPrice,
      loyalty_price: parseNumberInput(loyaltyPriceValue),
      pack_quantity: parseNumberInput(packQuantity),
      pack_unit: packUnit.trim() || null,
      pack_unit_quantity: parseNumberInput(packUnitQuantity),
      valid_from: validFromValue.trim() || null,
      valid_to: validToValue.trim() || null,
      price_primary_label: pricePrimaryLabel.trim() || null,
      price_without_card_label: priceWithoutCardLabel.trim() || null,
      image_placeholder_label: imagePlaceholderLabel.trim() || null,
      valid_until_short_template: validUntilShortTemplate.trim() || null,
      promo_badge: topLabel.trim() || null,
      card_hint: hasLoyaltyCardPrice ? "S vernostni kartou" : "Bez vernostni karty",
      manual_rank: Number(manualRank) || 10,
      featured,
      featured_priority: Number(featuredPriority) || 0,
      featured_slot_type: featuredSlotType,
      featured_placement: featuredPlacement.trim() || "homepage,prehled",
      section_key: sectionKey,
      card_size: "featured",
      highlight_color: featured ? highlightColorValue.trim() || null : null,
      featured_store_id: featuredStoreId.trim() || null,
      featured_target_category: featuredTargetCategory.trim() || null,
      featured_target_subcategory: featuredTargetSubcategory.trim() || null,
      featured_target_segment: featuredTargetSegment.trim() || null,
      featured_starts_at: featuredStartsAt.trim() || null,
      featured_ends_at: featuredEndsAt.trim() || null,
      featured_window_label: featuredWindowLabel.trim() || null,
      locked_fields: lockedFields.split(",").map((item) => item.trim()).filter(Boolean),
    };
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(FEED_ITEM_COUNT_STORAGE_KEY);
    const parsed = raw ? Number(raw) : DEFAULT_FEED_ITEM_COUNT;
    const clamped = clampFeedItemCount(parsed);
    setFeedItemCount(clamped);
    setFeedItemCountInput(String(clamped));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(FEED_ITEM_COUNT_STORAGE_KEY, String(feedItemCount));
  }, [feedItemCount]);

  useEffect(() => {
    let cancelled = false;
    if (products.length > 0) {
      setPreviewProducts(sortProductsForEditor(products).slice(0, feedItemCount));
      setPreviewLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setPreviewLoading(true);
    void getJson<OfferPresentationModel[]>(
      `/api/admin/editorial-preview?limit=${feedItemCount}`,
    )
      .then((rows) => {
        if (cancelled) return;
        setPreviewProducts(sortProductsForEditor(rows));
        setPreviewLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewProducts([]);
        setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [feedItemCount, products]);

  useEffect(() => {
    setBuilderItems(previewProducts.slice(0, feedItemCount));
  }, [feedItemCount, previewProducts]);

  useEffect(() => {
    setReviewItems(reviewQueue.filter((item) => item.queue_type !== "override_import_conflict"));
  }, [reviewQueue]);

  useEffect(() => {
    if (!productOptions.length) return;
    const exists = productOptions.some((item) => item.token === selectedProductToken);
    if (!exists) {
      setSelectedProductToken(productOptions[0]!.token);
    }
  }, [productOptions, selectedProductToken]);

  useEffect(() => {
    let cancelled = false;
    if (!contentKey) return;
    void Promise.all([
      getJson<ContentAuditEntry[]>(`/api/admin/content?contentKey=${encodeURIComponent(contentKey)}&mode=history`),
      getJson<{ changed: boolean; previousValue: string; nextValue: string }>(`/api/admin/content?contentKey=${encodeURIComponent(contentKey)}&mode=diff`),
    ])
      .then(([historyItems, diff]) => {
        if (cancelled) return;
        setContentHistory(historyItems);
        setContentDiff(diff);
      })
      .catch(() => {
        if (cancelled) return;
        setContentHistory([]);
        setContentDiff(null);
      });
    return () => {
      cancelled = true;
    };
  }, [contentKey]);

  useEffect(() => {
    let cancelled = false;
    if (!product?.entityKey) return;
    void Promise.all([
      getJson<ProductAuditEntry[]>(`/api/admin/editorial?entityKey=${encodeURIComponent(product.entityKey)}&mode=history`),
      getJson<ProductDiff>(`/api/admin/editorial?entityKey=${encodeURIComponent(product.entityKey)}&mode=diff`),
    ])
      .then(([historyItems, diff]) => {
        if (cancelled) return;
        setProductHistory(historyItems);
        setProductDiff(diff);
      })
      .catch(() => {
        if (cancelled) return;
        setProductHistory([]);
        setProductDiff(null);
      });
    return () => {
      cancelled = true;
    };
  }, [product?.entityKey]);

  useEffect(() => {
    if (!product) return;
    setManualRank(String(product.manualRank ?? 10));
    setFeatured(Boolean(product.featured));
    setFeaturedPriority(String(product.featuredPriority ?? 50));
    setFeaturedSlotType(product.featuredSlotType ?? "global");
    setFeaturedPlacement(product.featuredPlacement ?? "homepage,prehled");
    setSectionKey(product.sectionKey ?? "homepage-default");
    setProductTitle(product.title ?? "");
    setProductStoreLabel(product.store ?? "");
    setProductImageUrl(product.imageUrl ?? "");
    setProductAltText(product.altText ?? "");
    setCurrentPriceValue(
      typeof product.currentPrice === "number" && Number.isFinite(product.currentPrice)
        ? String(product.currentPrice)
        : "",
    );
    setOriginalPriceValue(
      typeof product.originalPrice === "number" && Number.isFinite(product.originalPrice)
        ? String(product.originalPrice)
        : "",
    );
    setUnitPriceValue(
      typeof product.unitPriceValue === "number" && Number.isFinite(product.unitPriceValue)
        ? String(product.unitPriceValue)
        : "",
    );
    setUnitPriceUnit(product.unitPriceUnit ?? "");
    setHasLoyaltyCardPrice(Boolean(product.hasCardPrice));
    setLoyaltyPriceValue(
      typeof product.loyaltyPrice === "number" && Number.isFinite(product.loyaltyPrice)
        ? String(product.loyaltyPrice)
        : "",
    );
    setPackQuantity(
      typeof product.packQuantity === "number" && Number.isFinite(product.packQuantity)
        ? String(product.packQuantity)
        : "",
    );
    setPackUnit(product.packUnit ?? "");
    setPackUnitQuantity(
      typeof product.packUnitQuantity === "number" && Number.isFinite(product.packUnitQuantity)
        ? String(product.packUnitQuantity)
        : "",
    );
    setValidFromValue(product.validFromRaw ?? "");
    setValidToValue(product.validToRaw ?? "");
    setPricePrimaryLabel(product.labels?.pricePrimaryLabel ?? "");
    setPriceWithoutCardLabel(product.labels?.priceWithoutCardLabel ?? "");
    setImagePlaceholderLabel(product.labels?.imagePlaceholderLabel ?? "");
    setValidUntilShortTemplate(product.labels?.validUntilShortTemplate ?? "");
    setTopLabel(product.promoBadge ?? "");
    setFeaturedStoreId(product.featuredStoreId ?? "");
    setFeaturedTargetCategory(product.featuredCategory ?? "");
    setFeaturedTargetSubcategory(product.featuredSubcategory ?? "");
    setFeaturedTargetSegment(product.featuredSegment ?? "");
    setFeaturedStartsAt(product.featuredStartsAt ?? "");
    setFeaturedEndsAt(product.featuredEndsAt ?? "");
    setFeaturedWindowLabel(product.featuredWindowLabel ?? "");
    setHighlightColorValue(product.highlightColor ?? "#fde68a");
  }, [product]);

  useEffect(() => {
    let cancelled = false;
    void refreshConflictQueue()
      .then(() => {
        if (cancelled) return;
      })
      .catch(() => {
        if (!cancelled) setConflicts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getJson<MetricsPayload>("/api/health/metrics")
      .then((payload) => {
        if (!cancelled) setMetrics(payload);
      })
      .catch(() => {
        if (!cancelled) setMetrics(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const localFeedMetrics = useMemo(() => {
    const total = previewProducts.length;
    const featuredCount = previewProducts.filter((item) => item.featured).length;
    const withSavings = previewProducts.filter((item) => (item.savings ?? 0) > 0);
    const avgSavings =
      withSavings.length > 0
        ? Math.round(withSavings.reduce((sum, item) => sum + (item.savings ?? 0), 0) / withSavings.length)
        : 0;
    const sectionCount = new Set(previewProducts.map((item) => item.sectionKey ?? "homepage-default")).size;
    return { total, featuredCount, avgSavings, sectionCount };
  }, [previewProducts]);

  const personaPreview = useMemo(() => {
    return getPersonaPreviewProducts(builderItems, persona);
  }, [builderItems, persona]);

  const selectedEntityKey = product?.entityKey ?? null;
  const activeReviewItemsForProduct = useMemo(
    () =>
      reviewItems.filter((item) => {
        const entityKey = getQueueEntityKey(item);
        return Boolean(selectedEntityKey) && entityKey === selectedEntityKey;
      }),
    [reviewItems, selectedEntityKey],
  );
  const activeConflictForProduct = useMemo(
    () =>
      conflicts.find((item) => {
        const entityKey = getQueueEntityKey(item);
        return Boolean(selectedEntityKey) && entityKey === selectedEntityKey;
      }) ?? null,
    [conflicts, selectedEntityKey],
  );
  const missingImageIssue = activeReviewItemsForProduct.some(
    (item) => item.queue_type === "missing_image",
  );
  const editorPreviewCard = useMemo(() => {
    if (!product) return null;
    return buildProductCardPreviewData(product, {
      name: productTitle || product.title,
      store: productStoreLabel || product.store,
      imageUrl: productImageUrl || null,
      currentPrice: parseNumberInput(currentPriceValue) ?? product.currentPrice ?? 0,
      originalPrice:
        parseNumberInput(originalPriceValue) ?? product.originalPrice ?? product.currentPrice ?? 0,
      loyaltyPrice: parseNumberInput(loyaltyPriceValue) ?? product.loyaltyPrice ?? null,
      hasLoyaltyCard: hasLoyaltyCardPrice,
      unitPriceValue: parseNumberInput(unitPriceValue) ?? product.unitPriceValue ?? null,
      unitPriceUnit: unitPriceUnit || product.unitPriceUnit || null,
      validFrom: validFromValue || product.validFromRaw || undefined,
      validUntil: validToValue || product.validToRaw || undefined,
      primaryPriceLabel: pricePrimaryLabel || product.priceLabel,
      promoBadge: topLabel || product.promoBadge,
      cardHint: hasLoyaltyCardPrice ? "S vernostni kartou" : "Bez vernostni karty",
      featured,
      highlightColor: featured ? highlightColorValue || null : null,
      matchingExplanation: product.matchingExplanation ?? undefined,
    });
  }, [
    currentPriceValue,
    featured,
    hasLoyaltyCardPrice,
    highlightColorValue,
    loyaltyPriceValue,
    originalPriceValue,
    pricePrimaryLabel,
    product,
    productImageUrl,
    productStoreLabel,
    productTitle,
    topLabel,
    unitPriceUnit,
    unitPriceValue,
    validFromValue,
    validToValue,
  ]);
  const queueSummary = useMemo(
    () => ({
      conflicts: conflicts.length,
      missingImage: reviewItems.filter((item) => item.queue_type === "missing_image").length,
      lowConfidence: reviewItems.filter((item) => item.queue_type === "low_confidence").length,
      draftsReady: previewProducts.filter((item) => item.manualRank != null).length,
      featured: previewProducts.filter((item) => item.featured).length,
      publishedCards: previewProducts.length,
    }),
    [conflicts, previewProducts, reviewItems],
  );
  const filteredConflicts = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return conflicts.filter((item) => {
      if (!q) return true;
      const haystack = [
        item.extracted_name,
        item.product_family_key,
        item.queue_item_id,
        queueReason(item.detail),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [conflicts, queueSearch]);
  const filteredReviewItems = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return reviewItems.filter((item) => {
      if (reviewFilter !== "all" && item.queue_type !== reviewFilter) return false;
      if (!q) return true;
      const haystack = [
        item.extracted_name,
        item.product_family_key,
        item.queue_item_id,
        queueReason(item.detail),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [queueSearch, reviewFilter, reviewItems]);

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <section id="builder" style={{ display: "grid", gap: "12px" }}>
        <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          {[
            {
              label: "Konflikty importu",
              value: queueSummary.conflicts,
              tone: "#f59e0b",
              hint: "Vyžadují rozhodnutí",
            },
            {
              label: "Chybějící obrázky",
              value: queueSummary.missingImage,
              tone: "#ef4444",
              hint: "Vysoká priorita",
            },
            {
              label: "Rozpracované karty",
              value: queueSummary.draftsReady,
              tone: "#2563eb",
              hint: "Mají ruční zásah",
            },
            {
              label: "Zvýrazněné položky",
              value: queueSummary.featured,
              tone: "#0f766e",
              hint: "Aktivní merchandising",
            },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "16px",
                background: "#ffffff",
                boxShadow: "0 12px 30px rgba(15, 23, 42, 0.06)",
                display: "grid",
                gap: "8px",
              }}
            >
              <span style={{ color: "#64748b", fontSize: "13px" }}>{item.label}</span>
              <strong style={{ fontSize: "32px", lineHeight: 1, color: item.tone }}>
                {item.value}
              </strong>
              <span style={{ color: "#475569", fontSize: "13px" }}>{item.hint}</span>
            </div>
          ))}
        </div>
      </section>

      <section style={{ display: "grid", gap: "12px" }}>
        <h2>Sprava textu (diff, historie, rollback)</h2>
        <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "minmax(220px, 280px) 1fr" }}>
          <select
            value={contentKey}
            onChange={(event) => {
              const nextKey = event.target.value;
              const nextEntry = contentEntries.find((item) => item.contentKey === nextKey);
              setContentKey(nextKey);
              setContentValue(nextEntry?.value ?? "");
            }}
          >
            {contentEntries.map((entry) => (
              <option key={entry.contentKey} value={entry.contentKey}>
                {entry.contentKey}
              </option>
            ))}
          </select>
          <textarea
            rows={4}
            value={contentValue}
            onChange={(event) => setContentValue(event.target.value)}
          />
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", position: "sticky", bottom: 12, background: "rgba(248, 250, 252, 0.92)", padding: "12px", border: "1px solid #e2e8f0", borderRadius: "14px", backdropFilter: "blur(10px)", zIndex: 2 }}>
              <button
                type="button"
                style={actionButtonStyle("secondary")}
                onClick={() =>
              runAction(async () => {
                await postJson("/api/admin/content", {
                  contentKey,
                  action: "draft",
                  value: contentValue,
                });
                setStatus(`Draft ulozen: ${contentKey}`);
              })
            }
          >
            Ulozit draft
          </button>
              <button
                type="button"
                style={actionButtonStyle("secondary")}
                onClick={() =>
              runAction(async () => {
                await postJson("/api/admin/content", {
                  contentKey,
                  action: "override",
                  value: contentValue,
                });
                setStatus(`Override ulozen: ${contentKey}`);
              })
            }
          >
            Ulozit override
          </button>
              <button
                type="button"
                style={actionButtonStyle("primary")}
                onClick={() =>
              runAction(async () => {
                await postJson("/api/admin/content", {
                  contentKey,
                  action: "publish",
                  value: contentValue,
                });
                setStatus(`Publikovano: ${contentKey}`);
              })
            }
          >
            Publikovat
          </button>
          <button
            type="button"
            onClick={() =>
              runAction(async () => {
                await postJson("/api/admin/content", {
                  contentKey,
                  action: "rollback",
                });
                setStatus(`Rollback proveden: ${contentKey}`);
              })
            }
          >
            Rollback posledni verze
          </button>
        </div>
        {contentEntry ? (
          <div style={{ fontSize: "14px", color: "#475569" }}>
            Zdroj: <strong>{contentEntry.source}</strong> | upraveno {contentEntry.updatedAt ?? "-"} | publikovano {contentEntry.publishedAt ?? "-"}
          </div>
        ) : null}
        <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr" }}>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>Diff (predchozi)</strong>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: "12px" }}>{contentDiff?.previousValue || "-"}</pre>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>Diff (nova)</strong>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: "12px" }}>{contentDiff?.nextValue || "-"}</pre>
          </div>
        </div>
      </section>

      <section style={{ display: "grid", gap: "12px" }}>
        <h2>Vizualni merchandising editor (drag/drop + sekce + zamky)</h2>
        {previewLoading ? <div>Nacitam preview feed...</div> : null}
        {!previewLoading && productOptions.length === 0 ? (
          <div>Neni k dispozici zadny preview feed pro editor.</div>
        ) : null}
        <select
          value={selectedProductToken}
          onChange={(event) => setSelectedProductToken(event.target.value)}
          disabled={productOptions.length === 0}
        >
          {productOptions.map(({ token, product: item }) => (
            <option key={token} value={token}>
              {item.title} | {item.entityKey ?? item.id}
            </option>
          ))}
        </select>

        {product ? (
          <div style={{ display: "grid", gap: "8px", border: "1px solid #cbd5e1", borderRadius: "12px", padding: "12px" }}>
            <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "minmax(280px, 360px) 1fr" }}>
              <div style={{ display: "grid", gap: "10px", alignContent: "start" }}>
                <div style={{ display: "grid", gap: "6px" }}>
                  <div style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b" }}>
                    Prehled produktu
                  </div>
                  <div style={{ fontSize: "24px", fontWeight: 700, lineHeight: 1.2 }}>
                    {productTitle || product.title}
                  </div>
                  <div style={{ color: "#475569" }}>{productStoreLabel || product.store}</div>
                  <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                    {product.entityKey ?? product.id}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {activeConflictForProduct ? (
                    <span style={{ background: "#fef3c7", color: "#92400e", borderRadius: "999px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                      Konflikt importu
                    </span>
                  ) : null}
                  {missingImageIssue ? (
                    <span style={{ background: "#fee2e2", color: "#991b1b", borderRadius: "999px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                      Chybi obrazek
                    </span>
                  ) : null}
                  {featured ? (
                    <span style={{ background: "#dbeafe", color: "#1d4ed8", borderRadius: "999px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                      Zvyrazneno
                    </span>
                  ) : null}
                  {lockAi ? (
                    <span style={{ background: "#e2e8f0", color: "#334155", borderRadius: "999px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                      Zamceno AI
                    </span>
                  ) : null}
                </div>

                {missingImageIssue ? (
                  <div style={{ border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", borderRadius: "10px", padding: "10px 12px" }}>
                    Obrazek chybi. Dopln URL obrazku v sekci Obsah karty a pak uloz override nebo publish.
                  </div>
                ) : null}

                {editorPreviewCard ? (
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "16px", padding: "10px", background: "linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)", boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)" }}>
                    <div style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b", marginBottom: "10px" }}>
                      Nahled homepage karty
                    </div>
                    <ProductCard {...editorPreviewCard} />
                  </div>
                ) : null}
              </div>

              <div style={{ display: "grid", gap: "12px", alignContent: "start" }}>
            <div style={{ display: "grid", gap: "12px" }}>
              <section style={{ display: "grid", gap: "8px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <strong>Prehled produktu</strong>
                <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr" }}>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Nazev produktu
                    <input
                      value={productTitle}
                      onChange={(e) => setProductTitle(e.target.value)}
                      placeholder="Nazev pro verejne UI"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Obchod
                    <input
                      value={productStoreLabel}
                      onChange={(e) => setProductStoreLabel(e.target.value)}
                      placeholder="Tesco"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Horni stitek produktu
                    <input
                      value={topLabel}
                      onChange={(e) => setTopLabel(e.target.value)}
                      placeholder="Akce / S kartou / Top"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Sekce
                    <input value={sectionKey} onChange={(e) => setSectionKey(e.target.value)} />
                  </label>
                </div>
              </section>

              <section style={{ display: "grid", gap: "8px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <strong>Obsah karty</strong>
                <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr" }}>
                  <label style={{ display: "grid", gap: "4px" }}>
                    URL obrazku
                    <input
                      value={productImageUrl}
                      onChange={(e) => setProductImageUrl(e.target.value)}
                      placeholder="https://..."
                      style={
                        missingImageIssue
                          ? { borderColor: "#dc2626", outlineColor: "#dc2626" }
                          : undefined
                      }
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Placeholder pri chybejicim obrazku
                    <input
                      value={imagePlaceholderLabel}
                      onChange={(e) => setImagePlaceholderLabel(e.target.value)}
                      placeholder="Bez obrazku"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px", gridColumn: "1 / -1" }}>
                    Alt text obrazku
                    <input
                      value={productAltText}
                      onChange={(e) => setProductAltText(e.target.value)}
                      placeholder="Popis obrazku"
                    />
                  </label>
                </div>
              </section>

              <section style={{ display: "grid", gap: "8px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <strong>Ceny a nabidka</strong>
                <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr 1fr" }}>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Hlavni cena
                    <input
                      value={currentPriceValue}
                      onChange={(e) => setCurrentPriceValue(e.target.value)}
                      placeholder="24.90"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Puvodni cena
                    <input
                      value={originalPriceValue}
                      onChange={(e) => setOriginalPriceValue(e.target.value)}
                      placeholder="29.90"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Jednotkova cena
                    <input
                      value={unitPriceValue}
                      onChange={(e) => setUnitPriceValue(e.target.value)}
                      placeholder="12.45"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Jednotka jednotkove ceny
                    <input
                      value={unitPriceUnit}
                      onChange={(e) => setUnitPriceUnit(e.target.value)}
                      placeholder="100 g"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Label hlavni ceny
                    <input
                      value={pricePrimaryLabel}
                      onChange={(e) => setPricePrimaryLabel(e.target.value)}
                      placeholder="Hlavni cena"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Label bez karty
                    <input
                      value={priceWithoutCardLabel}
                      onChange={(e) => setPriceWithoutCardLabel(e.target.value)}
                      placeholder="Nabidka bez karty"
                    />
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input
                      type="checkbox"
                      checked={hasLoyaltyCardPrice}
                      onChange={(e) => setHasLoyaltyCardPrice(e.target.checked)}
                    />
                    Nabidka s kartou
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Cena s kartou
                    <input
                      value={loyaltyPriceValue}
                      onChange={(e) => setLoyaltyPriceValue(e.target.value)}
                      placeholder="19.90"
                    />
                  </label>
                </div>
              </section>

              <section style={{ display: "grid", gap: "8px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <strong>Platnost</strong>
                <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr 1fr" }}>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Platnost nabidky od
                    <input
                      value={validFromValue}
                      onChange={(e) => setValidFromValue(e.target.value)}
                      placeholder="2026-04-20"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Platnost nabidky do
                    <input
                      value={validToValue}
                      onChange={(e) => setValidToValue(e.target.value)}
                      placeholder="2026-04-27"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Text / sablona platnosti na karte
                    <input
                      value={validUntilShortTemplate}
                      onChange={(e) => setValidUntilShortTemplate(e.target.value)}
                      placeholder="do {date}"
                    />
                  </label>
                </div>
              </section>

              <section style={{ display: "grid", gap: "8px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <strong>Merchandising a topovani</strong>
                <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr 1fr" }}>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Manual rank
                    <input value={manualRank} onChange={(e) => setManualRank(e.target.value)} />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Priorita topovani (0-100)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={featuredPriority}
                      onChange={(e) => setFeaturedPriority(e.target.value)}
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Placement / slot
                    <select value={featuredSlotType} onChange={(e) => setFeaturedSlotType(e.target.value)}>
                      <option value="global">Homepage + prehled</option>
                      <option value="homepage">Homepage</option>
                      <option value="prehled">/prehled</option>
                      <option value="section">Sekce</option>
                    </select>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                    Zvyraznit produkt
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input type="checkbox" checked={lockAi} onChange={(e) => setLockAi(e.target.checked)} />
                    Zamknout AI
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Public placement poznamka
                    <input
                      value={featuredPlacement}
                      onChange={(e) => setFeaturedPlacement(e.target.value)}
                      placeholder="homepage,prehled"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Barevne podbarveni karty
                    <select
                      value={highlightColorValue}
                      onChange={(e) => setHighlightColorValue(e.target.value)}
                    >
                      <option value="#fde68a">Zluta</option>
                      <option value="#fcd34d">Amber</option>
                      <option value="#bfdbfe">Modra</option>
                      <option value="#bbf7d0">Zelena</option>
                      <option value="#fecaca">Cervena</option>
                      <option value="#ddd6fe">Fialova</option>
                    </select>
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Topovani plati pro obchod
                    <select value={featuredStoreId} onChange={(e) => setFeaturedStoreId(e.target.value)}>
                      {STORE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Cilova kategorie (volitelne)
                    <input
                      value={featuredTargetCategory}
                      onChange={(e) => setFeaturedTargetCategory(e.target.value)}
                      placeholder="Napoje"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Cilova podkategorie (volitelne)
                    <input
                      value={featuredTargetSubcategory}
                      onChange={(e) => setFeaturedTargetSubcategory(e.target.value)}
                      placeholder="Kola"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Cilovy segment (volitelne)
                    <input
                      value={featuredTargetSegment}
                      onChange={(e) => setFeaturedTargetSegment(e.target.value)}
                      placeholder="cart_user"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Doba zvyrazneni / obchodni okno
                    <input
                      value={featuredWindowLabel}
                      onChange={(e) => setFeaturedWindowLabel(e.target.value)}
                      placeholder="Velikonocni topovani"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Platnost topovani od
                    <input
                      value={featuredStartsAt}
                      onChange={(e) => setFeaturedStartsAt(e.target.value)}
                      placeholder="2026-04-20T00:00:00Z"
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px" }}>
                    Platnost topovani do
                    <input
                      value={featuredEndsAt}
                      onChange={(e) => setFeaturedEndsAt(e.target.value)}
                      placeholder="2026-04-27T23:59:59Z"
                    />
                  </label>
                </div>
              </section>

              <section style={{ display: "grid", gap: "8px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
                <strong>Technicke detaily</strong>
                <details>
                  <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                    Zobrazit technicke detaily
                  </summary>
                  <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr 1fr", marginTop: "10px" }}>
                    <label style={{ display: "grid", gap: "4px" }}>
                      Pocet kusu / baleni
                      <input
                        value={packQuantity}
                        onChange={(e) => setPackQuantity(e.target.value)}
                        placeholder="1"
                      />
                    </label>
                    <label style={{ display: "grid", gap: "4px" }}>
                      Jednotka baleni
                      <input
                        value={packUnit}
                        onChange={(e) => setPackUnit(e.target.value)}
                        placeholder="g / ml / ks"
                      />
                    </label>
                    <label style={{ display: "grid", gap: "4px" }}>
                      Gramaz / objem / pocet na kus
                      <input
                        value={packUnitQuantity}
                        onChange={(e) => setPackUnitQuantity(e.target.value)}
                        placeholder="500"
                      />
                    </label>
                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "10px", background: "#f8fafc" }}>
                      <strong>Canonical key</strong>
                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                        {product.entityKey ?? "-"}
                      </div>
                    </div>
                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "10px", background: "#f8fafc" }}>
                      <strong>Alias info</strong>
                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                        {product.labels?.pricePrimaryLabel ?? "-"}
                      </div>
                    </div>
                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "10px", background: "#f8fafc" }}>
                      <strong>Matching reason</strong>
                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                        {product.matchingExplanation ?? "-"}
                      </div>
                    </div>
                    <label style={{ display: "grid", gap: "4px", gridColumn: "1 / -1" }}>
                      Zamcene fieldy
                      <input
                        value={lockedFields}
                        onChange={(e) => setLockedFields(e.target.value)}
                        placeholder="title,image_url,matching_key_override"
                        style={{ width: "100%" }}
                      />
                    </label>
                  </div>
                </details>
              </section>
            </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                style={actionButtonStyle("secondary")}
                onClick={() =>
                  runAction(async () => {
                    if (!product.entityKey) {
                      setStatus("Tento produkt nema entityKey, nelze ulozit override.");
                      return;
                    }
                    await postJson("/api/admin/editorial", {
                      kind: "override",
                      entityKey: product.entityKey,
                      action: "draft",
                      adminLockAi: lockAi,
                      payload: buildProductPayload(),
                    });
                    await refreshEditorialQueues();
                    setStatus(`Produktovy draft ulozen: ${product.entityKey}`);
                  })
                }
              >
                Ulozit produkt (draft)
              </button>
              <button
                type="button"
                style={actionButtonStyle("secondary")}
                onClick={() =>
                  runAction(async () => {
                    if (!product.entityKey) {
                      setStatus("Tento produkt nema entityKey, nelze ulozit override.");
                      return;
                    }
                    await postJson("/api/admin/editorial", {
                      kind: "override",
                      entityKey: product.entityKey,
                      action: "override",
                      adminLockAi: lockAi,
                      payload: buildProductPayload(),
                    });
                    await refreshEditorialQueues();
                    setStatus(`Produktovy override ulozen: ${product.entityKey}`);
                  })
                }
              >
                Ulozit produkt (override)
              </button>
              <button
                type="button"
                style={actionButtonStyle("primary")}
                onClick={() =>
                  runAction(async () => {
                    if (!product.entityKey) return;
                    await postJson("/api/admin/editorial", {
                      kind: "override",
                      entityKey: product.entityKey,
                      action: "publish",
                      adminLockAi: lockAi,
                      payload: buildProductPayload(),
                    });
                    await refreshEditorialQueues();
                    setStatus(`Produkt publikovan: ${product.entityKey}`);
                  })
                }
              >
                Publikovat produkt
              </button>
            </div>
            <div style={{ display: "grid", gap: "8px" }}>
              <strong>Historie verzi (produkt)</strong>
              {productHistory.slice(0, 6).map((item) => (
                <div key={item.id} style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px", display: "flex", justifyContent: "space-between", gap: "8px" }}>
                  <span>{item.action} | {item.actor_email ?? "-"} | {item.created_at}</span>
                  <button
                    type="button"
                    style={actionButtonStyle("primary")}
                    onClick={() =>
                      runAction(async () => {
                        if (!product.entityKey) return;
                        await postJson("/api/admin/editorial", {
                          kind: "rollback",
                          entityKey: product.entityKey,
                          auditId: item.id,
                        });
                        await refreshEditorialQueues();
                        setStatus(`Rollback produktu: ${product.entityKey}`);
                      })
                    }
                  >
                    Rollback na tuto verzi
                  </button>
                </div>
              ))}
              <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
                <strong>Zmenene fieldy:</strong> {(productDiff?.changedFields ?? []).join(", ") || "-"}
              </div>
            </div>
          </div>
        ) : null}

        <div style={{ display: "grid", gap: "8px" }}>
          <strong>Builder homepage feedu (drag & drop)</strong>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <label>
              Pocet polozek ve feedu
              <input
                type="number"
                min={MIN_FEED_ITEM_COUNT}
                max={MAX_FEED_ITEM_COUNT}
                value={feedItemCountInput}
                onChange={(e) => setFeedItemCountInput(e.target.value)}
                style={{ marginLeft: "8px", width: "90px" }}
              />
            </label>
            <button
              type="button"
              style={actionButtonStyle("secondary")}
              onClick={() =>
                runAction(async () => {
                  const nextCount = clampFeedItemCount(Number(feedItemCountInput));
                  setFeedItemCount(nextCount);
                  setFeedItemCountInput(String(nextCount));
                  await refreshPreview(nextCount);
                  setStatus(`Preview feed obnoven pro ${nextCount} polozek.`);
                })
              }
            >
              Obnovit preview
            </button>
            <label>
              Persona preview
              <select value={persona} onChange={(e) => setPersona(e.target.value as "all" | "budget" | "family")}>
                <option value="all">Vsichni</option>
                <option value="budget">Rozpocet</option>
                <option value="family">Rodina</option>
              </select>
            </label>
                  <button
                    type="button"
                    style={actionButtonStyle("secondary")}
                    onClick={() =>
                runAction(async () => {
                  const now = new Date();
                  const builderStartsAt = now.toISOString();
                  const builderEndsAt = new Date(now.getTime() + 30 * 86400000).toISOString();
                  for (let index = 0; index < builderItems.length; index += 1) {
                    const item = builderItems[index]!;
                    if (!item.entityKey) continue;
                    await postJson("/api/admin/editorial", {
                      kind: "override",
                      entityKey: item.entityKey,
                      action: "publish",
                      adminLockAi: true,
                      payload: {
                        title: item.title,
                        image_url: item.imageUrl,
                        alt_text: item.altText,
                        manual_rank: index + 1,
                        featured: index < 2,
                        featured_priority: index < 2 ? 100 - index : 0,
                        featured_slot_type: "homepage",
                        featured_placement: "homepage",
                        featured_starts_at: index < 2 ? builderStartsAt : null,
                        featured_ends_at: index < 2 ? builderEndsAt : null,
                        highlight_color: index < 2 ? "#fde68a" : null,
                        section_key: sectionKey,
                        card_size: index === 0 ? "hero" : "default",
                        locked_fields: ["title", "image_url", "matching_key_override"],
                      },
                    });
                  }
                  const persistedBuilder = builderItems.map((item, index) => ({
                    ...item,
                    manualRank: index + 1,
                    featured: index < 2,
                    sectionKey,
                  }));
                  setBuilderItems(persistedBuilder);
                  setPreviewProducts((current) =>
                    sortProductsForEditor(
                      current.map((item) => {
                        const next = persistedBuilder.find(
                          (candidate) => candidate.entityKey === item.entityKey,
                        );
                        return next ?? item;
                      }),
                    ),
                  );
                  setStatus("Poradi homepage builderu bylo ulozeno a publikovano.");
                })
              }
            >
              Ulozit poradi builderu
            </button>
          </div>
          <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "minmax(260px, 320px) 1fr" }}>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "8px" }}>
              {builderItems.map((item, index) => (
                <li
                  key={`${item.entityKey ?? item.id}-${index}`}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex == null || dragIndex === index) return;
                    setBuilderItems((prev) => reorder(prev, dragIndex, index));
                    setDragIndex(null);
                  }}
                  style={{ border: "1px solid #cbd5e1", borderRadius: "12px", padding: "10px 12px", display: "grid", gap: "6px", background: "#ffffff", boxShadow: "0 8px 24px rgba(15, 23, 42, 0.06)" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <strong>{index + 1}. {item.title}</strong>
                    <span style={{ color: "#64748b", fontSize: "12px" }}>
                      rank {index + 1}
                    </span>
                  </div>
                  <div style={{ color: "#64748b", fontSize: "13px" }}>
                    {item.store}
                  </div>
                  <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                    {item.entityKey}
                  </div>
                </li>
              ))}
            </ul>
            <div style={{ border: "1px solid #cbd5e1", borderRadius: "14px", padding: "12px", background: "linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "center", marginBottom: "10px" }}>
                <div>
                  <strong>Persona preview ({personaPreview.length})</strong>
                  <div style={{ color: "#64748b", fontSize: "13px", marginTop: "4px" }}>
                    Nahled pouziva stejnou produktovou kartu jako homepage a stejny rozsah feedu.
                  </div>
                </div>
                <span style={{ color: "#64748b", fontSize: "12px" }}>
                  Persona: {persona === "all" ? "Vsichni" : persona === "family" ? "Rodina" : "Rozpocet"} | Feed: {feedItemCount}
                </span>
              </div>
              <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                {personaPreview.map((item, index) => (
                  <ProductCard
                    key={`persona-${item.entityKey ?? item.id}-${index}`}
                    {...buildProductCardPreviewData(item)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="conflicts" style={{ display: "grid", gap: "12px" }}>
        <h2>Workflow konfliktu importu</h2>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <input
            value={queueSearch}
            onChange={(e) => setQueueSearch(e.target.value)}
            placeholder="Hledat konflikt nebo review polozku..."
            style={{ minWidth: "280px", padding: "10px 12px", borderRadius: "10px", border: "1px solid #cbd5e1" }}
          />
          <span style={{ color: "#64748b", fontSize: "13px" }}>
            Aktivni konflikty: {filteredConflicts.length}
          </span>
        </div>
        <div style={{ display: "grid", gap: "8px" }}>
          {filteredConflicts.length === 0 ? <div>Zadny aktivni konflikt importu.</div> : null}
          {filteredConflicts.slice(0, 8).map((item) => (
            <div key={item.queue_item_id} style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px", display: "grid", gap: "6px" }}>
              <strong>{item.extracted_name ?? item.product_family_key}</strong>
              <span>queue item: {item.queue_item_id}</span>
              {queueReason(item.detail) ? (
                <span style={{ color: "#475569", fontSize: "14px" }}>
                  Duvod: {queueReason(item.detail)}
                </span>
              ) : null}
              <div style={{ display: "grid", gap: "6px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "10px", background: "#f8fafc" }}>
                <span style={{ fontSize: "12px", color: "#64748b" }}>Nazev nyni</span>
                <strong>{item.product_family_key ?? item.extracted_name ?? "-"}</strong>
                <span style={{ fontSize: "12px", color: "#64748b" }}>Nazev z importu</span>
                <strong>{item.extracted_name ?? "-"}</strong>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    style={actionButtonStyle("secondary")}
                    onClick={() =>
                    runAction(async () => {
                      await openQueueItemInEditor(item);
                    })
                  }
                >
                  Otevrit v editoru
                </button>
                <button
                  type="button"
                  style={actionButtonStyle("secondary")}
                  onClick={() =>
                    runAction(async () => {
                      await postJson("/api/admin/editorial", {
                        kind: "resolve_conflict",
                        queueItemId: item.queue_item_id,
                        entityKey: getQueueEntityKey(item),
                        resolution: "keep_override",
                      });
                      await refreshEditorialQueues();
                      setStatus(`Konflikt vyresen: ponechan override (${item.queue_item_id})`);
                    })
                  }
                >
                  Ponechat override
                </button>
                <button
                  type="button"
                  style={actionButtonStyle("danger")}
                  onClick={() =>
                    runAction(async () => {
                      await postJson("/api/admin/editorial", {
                        kind: "resolve_conflict",
                        queueItemId: item.queue_item_id,
                        entityKey: getQueueEntityKey(item),
                        resolution: "accept_import",
                      });
                      await refreshEditorialQueues();
                      setStatus(`Konflikt vyresen: prijat nazev z importu (${item.queue_item_id})`);
                    })
                  }
                >
                  Prijmout nazev z importu
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="metrics" style={{ display: "grid", gap: "12px" }}>
        <h2>Live metriky (zakladni feed)</h2>
        <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>Karty v lokalnim feedu</strong>
            <div>{localFeedMetrics.total}</div>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>Zvyraznene karty</strong>
            <div>{localFeedMetrics.featuredCount}</div>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>Prumerna uspora</strong>
            <div>{localFeedMetrics.avgSavings} Kc</div>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>Sekce</strong>
            <div>{localFeedMetrics.sectionCount}</div>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>API publikovano</strong>
            <div>{metrics?.publishedCount ?? "-"}</div>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
            <strong>API duplicity</strong>
            <div>{metrics?.duplicateKeyGroups ?? "-"}</div>
          </div>
        </div>
      </section>

      <section id="search" style={{ display: "grid", gap: "12px" }}>
        <h2>Globalni admin vyhledavani</h2>
        <div style={{ display: "flex", gap: "8px" }}>
          <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Najit produkt, text, alias, pravidlo..." />
          <button
            type="button"
            style={actionButtonStyle("secondary")}
            onClick={() =>
              runAction(async () => {
                const results = await getJson<AdminSearchResult[]>(
                  `/api/admin/editorial?q=${encodeURIComponent(searchQuery)}`,
                );
                setSearchResults(results);
              })
            }
          >
            Hledat
          </button>
        </div>
        <div style={{ display: "grid", gap: "8px" }}>
          {searchResults.map((item, index) => (
            <div key={`${item.kind}-${item.label}-${index}`} style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "8px" }}>
              <strong>{item.kind}</strong> | {item.label}
            </div>
          ))}
        </div>
      </section>

      <section id="review" style={{ display: "grid", gap: "12px" }}>
        <h2>Review fronta</h2>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          {[
            { value: "all", label: `Vse (${reviewItems.length})` },
            { value: "missing_image", label: `Chybi obrazek (${queueSummary.missingImage})` },
            { value: "low_confidence", label: `Nizka jistota (${queueSummary.lowConfidence})` },
          ].map((chip) => (
            <button
              key={chip.value}
              type="button"
              style={{
                ...actionButtonStyle(reviewFilter === chip.value ? "primary" : "secondary"),
                padding: "8px 12px",
              }}
              onClick={() =>
                setReviewFilter(chip.value as "all" | "missing_image" | "low_confidence")
              }
            >
              {chip.label}
            </button>
          ))}
        </div>
        <div style={{ display: "grid", gap: "8px" }}>
          {filteredReviewItems.length === 0 ? <div>Zadne aktivni polozky ve review fronte.</div> : null}
          {filteredReviewItems.map((item) => (
            <div
              key={`${item.queue_type}-${item.queue_item_id}`}
              style={{ border: "1px solid #cbd5e1", borderRadius: "12px", padding: "12px" }}
            >
              <div style={{ display: "grid", gap: "6px" }}>
                <strong>{queueTypeLabel(item.queue_type)}</strong>
                <span>{item.extracted_name ?? item.product_family_key ?? item.queue_item_id}</span>
                {queueReason(item.detail) ? (
                  <span style={{ color: "#475569", fontSize: "14px" }}>
                    Duvod: {queueReason(item.detail)}
                  </span>
                ) : null}
                {item.queue_type === "missing_image" ? (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      style={actionButtonStyle("secondary")}
                      onClick={() =>
                        runAction(async () => {
                          await openQueueItemInEditor(item);
                        })
                      }
                    >
                      Otevrit v editoru
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      {status ? <div role="status">{status}</div> : null}
    </div>
  );
}
