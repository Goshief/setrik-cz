"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminEditorOfferItem } from "@/lib/loadAdminEditorData";
import type { OfferAdminOverrideDetail } from "@/lib/offerAdminOverrideDetail";

type TabId =
  | "real"
  | "homepage"
  | "missing-images"
  | "featured"
  | "hidden"
  | "debug";

type Props = {
  selectedOffer: OfferAdminOverrideDetail | null;
  homepageItems: AdminEditorOfferItem[];
  realItems: AdminEditorOfferItem[];
  debugItems: AdminEditorOfferItem[];
  missingImageItems: AdminEditorOfferItem[];
  featuredItems: AdminEditorOfferItem[];
  hiddenItems: AdminEditorOfferItem[];
  homepagePreviewCount: number;
  publicHomepageCount: number;
  cmsMode?: boolean;
};

type EditableOffer = {
  offerId: string;
  entityKey: string | null;
  title: string;
  storeLabel: string;
  imageUrl: string | null;
  hideImage: boolean;
  altText: string | null;
  price: number | null;
  originalPrice: number | null;
  loyaltyPrice: number | null;
  badge: string;
  cardHint: string | null;
  featured: boolean;
  manualRank: number | null;
  category: string | null;
  subcategory: string | null;
  hasLoyaltyCardPrice: boolean;
  unitPriceValue: number | null;
  unitPriceUnit: string | null;
  packQuantity: number | null;
  packUnit: string | null;
  packUnitQuantity: number | null;
  validFrom: string | null;
  validTo: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  searchKeywords: string[];
  matchingKeyOverride: string | null;
  matchingExplanation: string | null;
  visible: boolean;
  adminPayload: Record<string, unknown>;
  /** Pro uložení obrázku scope product_type (viz offer_image_overrides). */
  productTypeKey?: string | null;
};

export type ImagePickerItem = {
  id: string;
  imageUrl: string;
  storageKey: string;
  label: string;
  readableName?: string;
  canonicalType?: string;
  aliases?: string[];
  searchKeywords?: string[];
  negativeAliases?: string[];
  altText: string;
  source: string;
  score: number;
  reasons: string[];
  rejectedReasons: string[];
  recommended: boolean;
};

function tabLabel(id: TabId): string {
  switch (id) {
    case "real":
      return "Všechny nabídky";
    case "homepage":
      return "Na homepage";
    case "missing-images":
      return "Chybějící obrázky";
    case "featured":
      return "Zvýrazněné";
    case "hidden":
      return "Skryté";
    case "debug":
      return "Test/debug data";
  }
}

function AdminOfferThumb({ imageUrl, title, hidden = false }: { imageUrl: string | null; title: string; hidden?: boolean }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(!hidden && imageUrl && !failed);

  return (
    <div style={{ width: 80, height: 80, borderRadius: 8, overflow: "hidden", background: "#f8fafc", display: "grid", placeItems: "center" }}>
      {hidden ? null : showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl!}
          alt=""
          title={title}
          onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <span style={{ fontSize: 11, color: "#475569", textAlign: "center", lineHeight: 1.25, padding: 6, fontWeight: 700 }}>{title}</span>
      )}
    </div>
  );
}

function itemToEditableOffer(item: AdminEditorOfferItem): EditableOffer {
  return {
    offerId: item.offerId,
    entityKey: item.entityKey,
    title: item.title,
    storeLabel: item.store,
    imageUrl: item.imageUrl,
    hideImage: false,
    altText: null,
    price: item.price,
    originalPrice: null,
    loyaltyPrice: null,
    badge: item.badge,
    cardHint: null,
    featured: item.featured,
    manualRank: null,
    category: item.category,
    subcategory: item.subcategory,
    hasLoyaltyCardPrice: item.hasCardPrice,
    unitPriceValue: null,
    unitPriceUnit: null,
    packQuantity: null,
    packUnit: null,
    packUnitQuantity: null,
    validFrom: null,
    validTo: null,
    seoTitle: null,
    seoDescription: null,
    seoKeywords: [],
    searchKeywords: [],
    matchingKeyOverride: null,
    matchingExplanation: null,
    visible: item.visible,
    adminPayload: {},
    productTypeKey: null,
  };
}

function detailToEditableOffer(detail: OfferAdminOverrideDetail | null): EditableOffer | null {
  if (!detail) return null;
  return {
    offerId: detail.offerId,
    entityKey: detail.entityKey,
    title: detail.title,
    storeLabel: detail.storeLabel,
    imageUrl: detail.imageUrl,
    hideImage: detail.hideImage,
    altText: detail.altText,
    price: detail.price,
    originalPrice: detail.originalPrice,
    loyaltyPrice: detail.loyaltyPrice,
    badge: detail.badge,
    cardHint: detail.cardHint,
    featured: detail.featured,
    manualRank: detail.manualRank,
    category: detail.category,
    subcategory: detail.subcategory,
    hasLoyaltyCardPrice: detail.hasLoyaltyCardPrice,
    unitPriceValue: detail.unitPriceValue,
    unitPriceUnit: detail.unitPriceUnit,
    packQuantity: detail.packQuantity,
    packUnit: detail.packUnit,
    packUnitQuantity: detail.packUnitQuantity,
    validFrom: detail.validFrom,
    validTo: detail.validTo,
    seoTitle: detail.seoTitle,
    seoDescription: detail.seoDescription,
    seoKeywords: detail.seoKeywords,
    searchKeywords: detail.searchKeywords,
    matchingKeyOverride: detail.matchingKeyOverride,
    matchingExplanation: detail.matchingExplanation,
    visible: detail.visible,
    adminPayload: detail.adminPayload,
    productTypeKey: detail.productTypeKey ?? null,
  };
}

function isPublicImageUrl(value: string | null): boolean {
  const url = value?.trim() ?? "";
  return /^https?:\/\//i.test(url);
}

function isPlaceholderImageUrl(value: string | null): boolean {
  const url = value?.trim() ?? "";
  return /(^https?:\/\/)?placehold\.co\//i.test(url);
}

function usableImageUrl(value: string | null): string | null {
  const url = value?.trim() ?? "";
  if (!isPublicImageUrl(url) || isPlaceholderImageUrl(url)) return null;
  return url;
}

function normalizeImageQuery(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function imageQueryAliases(value: string): string[] {
  const q = normalizeImageQuery(value);
  const aliases: Record<string, string[]> = {
    banany: ["banan"],
    jablka: ["jablko"],
    citrony: ["citron"],
    rajcata: ["rajce"],
    okurky: ["okurka"],
    hrusky: ["hruska"],
    pomerance: ["pomeranc"],
    mandarinky: ["mandarinka"],
    kureci: ["kureci_maso", "kureci_prsa", "kureci_stehno"],
    "kureci stehna": ["kureci_stehno"],
    "kureci prsni rizky": ["kureci_prsa"],
    "mlete maso": ["mlete_maso"],
    "bily jogurt": ["bily_jogurt"],
  };
  return [q, ...(aliases[q] ?? [])].filter(Boolean);
}

function imageSearchFields(item: ImagePickerItem): string {
  return [
    item.storageKey,
    item.label,
    item.readableName,
    item.canonicalType,
    item.altText,
    ...(item.aliases ?? []),
    ...(item.searchKeywords ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

function imageSearchBlocked(item: ImagePickerItem, query: string): boolean {
  const q = normalizeImageQuery(query);
  if (!q) return false;
  return (item.negativeAliases ?? []).some((alias) => {
    const normalizedAlias = normalizeImageQuery(alias);
    return normalizedAlias === q || normalizedAlias.includes(q) || q.includes(normalizedAlias);
  });
}

function imageSearchMatches(item: ImagePickerItem, query: string): boolean {
  const q = normalizeImageQuery(query);
  if (!q) return item.recommended;
  if (imageSearchBlocked(item, q)) return false;
  const haystack = normalizeImageQuery(imageSearchFields(item));
  return imageQueryAliases(q).some((alias) => {
    const normalizedAlias = normalizeImageQuery(alias);
    return haystack.includes(normalizedAlias) || haystack.split(" ").some((token) => token.startsWith(normalizedAlias));
  });
}

function sortImagePickerItems(a: ImagePickerItem, b: ImagePickerItem): number {
  return Number(b.recommended) - Number(a.recommended) || b.score - a.score || imageDisplayName(a).localeCompare(imageDisplayName(b));
}

export function imagePickerManualNotice(items: ImagePickerItem[]): string | null {
  return items.some((item) => item.recommended)
    ? null
    : "Nenalezen jistý match. Vyber obrázek ručně.";
}

export function filterImagePickerItemsForManualSearch(
  items: ImagePickerItem[],
  query: string,
): { items: ImagePickerItem[]; broadened: boolean } {
  const q = normalizeImageQuery(query);
  const sorted = [...items].sort(sortImagePickerItems);
  if (!q) {
    const recommended = sorted.filter((item) => item.recommended);
    return {
      items: recommended.length > 0 ? recommended : sorted,
      broadened: recommended.length === 0 && sorted.length > 0,
    };
  }

  const matched = sorted.filter((item) => imageSearchMatches(item, q));
  return {
    items: matched.length > 0 ? matched : sorted,
    broadened: matched.length === 0 && sorted.length > 0,
  };
}

function imageDisplayName(item: ImagePickerItem): string {
  return (item.readableName || item.label)
    .replace(/\.(png|jpg|jpeg|webp)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function AdminProductEditor({
  selectedOffer,
  homepageItems,
  realItems,
  debugItems,
  missingImageItems,
  featuredItems,
  hiddenItems,
  homepagePreviewCount,
  publicHomepageCount,
  cmsMode = false,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("real");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [homepageOnly, setHomepageOnly] = useState(false);
  const [listPage, setListPage] = useState(1);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [activeOffer, setActiveOffer] = useState<EditableOffer | null>(() =>
    detailToEditableOffer(selectedOffer),
  );
  const [localHomepageItems, setLocalHomepageItems] = useState(homepageItems);
  const [localRealItems, setLocalRealItems] = useState(realItems);
  const [localDebugItems, setLocalDebugItems] = useState(debugItems);
  const [localMissingImageItems, setLocalMissingImageItems] = useState(missingImageItems);
  const [localFeaturedItems, setLocalFeaturedItems] = useState(featuredItems);
  const [localHiddenItems, setLocalHiddenItems] = useState(hiddenItems);

  const [title, setTitle] = useState(activeOffer?.title ?? "");
  const [storeLabel, setStoreLabel] = useState(activeOffer?.storeLabel ?? "");
  const [imageUrl, setImageUrl] = useState(activeOffer?.imageUrl ?? "");
  const [hideImage, setHideImage] = useState(Boolean(activeOffer?.hideImage));
  const [altText, setAltText] = useState(activeOffer?.altText ?? "");
  const [price, setPrice] = useState(
    activeOffer?.price != null ? String(activeOffer.price) : "",
  );
  const [originalPrice, setOriginalPrice] = useState(
    activeOffer?.originalPrice != null ? String(activeOffer.originalPrice) : "",
  );
  const [loyaltyPrice, setLoyaltyPrice] = useState(
    activeOffer?.loyaltyPrice != null ? String(activeOffer.loyaltyPrice) : "",
  );
  const [badge, setBadge] = useState(activeOffer?.badge ?? "");
  const [cardHint, setCardHint] = useState(activeOffer?.cardHint ?? "");
  const [featured, setFeatured] = useState(Boolean(activeOffer?.featured));
  const [manualRank, setManualRank] = useState(
    activeOffer?.manualRank != null ? String(activeOffer.manualRank) : "",
  );
  const [visible, setVisible] = useState(Boolean(activeOffer?.visible ?? true));
  const [category, setCategory] = useState(activeOffer?.category ?? "");
  const [subcategory, setSubcategory] = useState(activeOffer?.subcategory ?? "");
  const [hasCard, setHasCard] = useState(Boolean(activeOffer?.hasLoyaltyCardPrice));
  const [unitPriceValue, setUnitPriceValue] = useState(
    activeOffer?.unitPriceValue != null ? String(activeOffer.unitPriceValue) : "",
  );
  const [unitPriceUnit, setUnitPriceUnit] = useState(activeOffer?.unitPriceUnit ?? "");
  const [packQuantity, setPackQuantity] = useState(
    activeOffer?.packQuantity != null ? String(activeOffer.packQuantity) : "",
  );
  const [packUnit, setPackUnit] = useState(activeOffer?.packUnit ?? "");
  const [packUnitQuantity, setPackUnitQuantity] = useState(
    activeOffer?.packUnitQuantity != null ? String(activeOffer.packUnitQuantity) : "",
  );
  const [validFrom, setValidFrom] = useState(activeOffer?.validFrom ?? "");
  const [validTo, setValidTo] = useState(activeOffer?.validTo ?? "");
  const [seoTitle, setSeoTitle] = useState(activeOffer?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(activeOffer?.seoDescription ?? "");
  const [seoKeywords, setSeoKeywords] = useState(activeOffer?.seoKeywords.join(", ") ?? "");
  const [searchKeywords, setSearchKeywords] = useState(activeOffer?.searchKeywords.join(", ") ?? "");
  const [matchingKeyOverride, setMatchingKeyOverride] = useState(activeOffer?.matchingKeyOverride ?? "");
  const [matchingExplanation, setMatchingExplanation] = useState(activeOffer?.matchingExplanation ?? "");
  const [extraPayloadJson, setExtraPayloadJson] = useState("{}");
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [imagePickerLoading, setImagePickerLoading] = useState(false);
  const [imagePickerItems, setImagePickerItems] = useState<ImagePickerItem[]>([]);
  const [imagePickerQuery, setImagePickerQuery] = useState("");
  const [debouncedImagePickerQuery, setDebouncedImagePickerQuery] = useState("");
  const [imagePickerError, setImagePickerError] = useState<string | null>(null);
  const [cardImageScope, setCardImageScope] = useState<"offer" | "entity" | "product_type">("offer");

  useEffect(() => {
    setLocalHomepageItems(homepageItems);
    setLocalRealItems(realItems);
    setLocalDebugItems(debugItems);
    setLocalMissingImageItems(missingImageItems);
    setLocalFeaturedItems(featuredItems);
    setLocalHiddenItems(hiddenItems);
  }, [debugItems, featuredItems, hiddenItems, homepageItems, missingImageItems, realItems]);

  useEffect(() => {
    const next = detailToEditableOffer(selectedOffer);
    setActiveOffer(next);
  }, [selectedOffer]);

  useEffect(() => {
    setTitle(activeOffer?.title ?? "");
    setStoreLabel(activeOffer?.storeLabel ?? "");
    setImageUrl(activeOffer?.imageUrl ?? "");
    setHideImage(Boolean(activeOffer?.hideImage));
    setAltText(activeOffer?.altText ?? "");
    setPrice(activeOffer?.price != null ? String(activeOffer.price) : "");
    setOriginalPrice(activeOffer?.originalPrice != null ? String(activeOffer.originalPrice) : "");
    setLoyaltyPrice(activeOffer?.loyaltyPrice != null ? String(activeOffer.loyaltyPrice) : "");
    setBadge(activeOffer?.badge ?? "");
    setCardHint(activeOffer?.cardHint ?? "");
    setFeatured(Boolean(activeOffer?.featured));
    setManualRank(activeOffer?.manualRank != null ? String(activeOffer.manualRank) : "");
    setVisible(Boolean(activeOffer?.visible ?? true));
    setCategory(activeOffer?.category ?? "");
    setSubcategory(activeOffer?.subcategory ?? "");
    setHasCard(Boolean(activeOffer?.hasLoyaltyCardPrice));
    setUnitPriceValue(activeOffer?.unitPriceValue != null ? String(activeOffer.unitPriceValue) : "");
    setUnitPriceUnit(activeOffer?.unitPriceUnit ?? "");
    setPackQuantity(activeOffer?.packQuantity != null ? String(activeOffer.packQuantity) : "");
    setPackUnit(activeOffer?.packUnit ?? "");
    setPackUnitQuantity(activeOffer?.packUnitQuantity != null ? String(activeOffer.packUnitQuantity) : "");
    setValidFrom(activeOffer?.validFrom ?? "");
    setValidTo(activeOffer?.validTo ?? "");
    setSeoTitle(activeOffer?.seoTitle ?? "");
    setSeoDescription(activeOffer?.seoDescription ?? "");
    setSeoKeywords(activeOffer?.seoKeywords.join(", ") ?? "");
    setSearchKeywords(activeOffer?.searchKeywords.join(", ") ?? "");
    setMatchingKeyOverride(activeOffer?.matchingKeyOverride ?? "");
    setMatchingExplanation(activeOffer?.matchingExplanation ?? "");
    setExtraPayloadJson(JSON.stringify(activeOffer?.adminPayload ?? {}, null, 2));
    setImagePickerQuery(activeOffer?.title ?? "");
    setDebouncedImagePickerQuery(activeOffer?.title ?? "");
  }, [activeOffer]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedImagePickerQuery(imagePickerQuery);
    }, 150);
    return () => window.clearTimeout(id);
  }, [imagePickerQuery]);

  const source = useMemo(() => {
    if (tab === "homepage") return localHomepageItems;
    if (tab === "missing-images") return localMissingImageItems;
    if (tab === "featured") return localFeaturedItems;
    if (tab === "hidden") return localHiddenItems;
    if (tab === "debug") return localDebugItems;
    return localRealItems;
  }, [localDebugItems, localFeaturedItems, localHiddenItems, localHomepageItems, localMissingImageItems, localRealItems, tab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return source
      .filter((item) => (homepageOnly ? localHomepageItems.some((h) => h.offerId === item.offerId) : true))
      .filter((item) => (categoryFilter ? (item.category ?? "").toLowerCase() === categoryFilter.toLowerCase() : true))
      .filter((item) =>
        q
          ? [item.offerId, item.title, item.store, item.badge, item.entityKey]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(q)
          : true,
      );
  }, [categoryFilter, localHomepageItems, homepageOnly, query, source]);

  const categoryOptions = useMemo(() => {
    return [...new Set(source.map((item) => item.category).filter(Boolean))] as string[];
  }, [source]);

  const filteredImagePickerItems = useMemo(() => {
    return filterImagePickerItemsForManualSearch(
      imagePickerItems,
      debouncedImagePickerQuery,
    );
  }, [debouncedImagePickerQuery, imagePickerItems]);

  const recommendedImagePickerItems = useMemo(
    () => imagePickerItems.filter((item) => item.recommended),
    [imagePickerItems],
  );
  const imagePickerNotice = imagePickerManualNotice(imagePickerItems);

  const reloadOfferDetail = useCallback(async (offerId: string): Promise<OfferAdminOverrideDetail> => {
    const response = await fetch(`/api/admin/offer-override?offerId=${encodeURIComponent(offerId)}`, {
      credentials: "same-origin",
    });
    const detail = (await response.json().catch(() => null)) as OfferAdminOverrideDetail | { error?: string } | null;
    const errorMessage = detail && "error" in detail ? detail.error : null;
    if (!response.ok || !detail || errorMessage || !("offerId" in detail && "title" in detail)) {
      throw new Error(errorMessage || "Detail produktu se nepodarilo nacist.");
    }
    const row = detail as OfferAdminOverrideDetail;
    setActiveOffer(detailToEditableOffer(row));
    return row;
  }, []);

  const refreshImagePickerItems = useCallback(async (offerId: string) => {
    setImagePickerLoading(true);
    setImagePickerError(null);
    try {
      const params = new URLSearchParams({ offerId });
      const q = debouncedImagePickerQuery.trim();
      if (q) params.set("q", q);
      const response = await fetch(`/api/admin/image-picker?${params.toString()}`, {
        credentials: "same-origin",
      });
      const payload = (await response.json().catch(() => null)) as
        | { items?: ImagePickerItem[]; error?: string }
        | null;
      if (!response.ok || payload?.error) {
        throw new Error(payload?.error ?? "Vyber obrazku se nepodarilo nacist.");
      }
      setImagePickerItems(payload?.items ?? []);
    } catch (error) {
      setImagePickerError(error instanceof Error ? error.message : "Vyber obrazku se nepodarilo nacist.");
      setImagePickerItems([]);
    } finally {
      setImagePickerLoading(false);
    }
  }, [debouncedImagePickerQuery]);

  useEffect(() => {
    if (!imagePickerOpen || !activeOffer) return;
    void refreshImagePickerItems(activeOffer.offerId);
  }, [imagePickerOpen, activeOffer, debouncedImagePickerQuery, refreshImagePickerItems]);

  function toggleBatch(offerId: string, checked: boolean) {
    setSelectedBatchIds((current) =>
      checked ? [...new Set([...current, offerId])] : current.filter((id) => id !== offerId),
    );
  }

  function updateLocalOffer(offerId: string, patch: Partial<AdminEditorOfferItem>) {
    const applyPatch = (items: AdminEditorOfferItem[]) =>
      items.map((item) => (item.offerId === offerId ? { ...item, ...patch } : item));
    setLocalHomepageItems(applyPatch);
    setLocalRealItems(applyPatch);
    setLocalDebugItems(applyPatch);
    setLocalMissingImageItems((items) => {
      const updated = applyPatch(items);
      if (patch.imageUrl === undefined) return updated;
      return updated.filter((item) => !item.imageUrl);
    });
    setLocalFeaturedItems((items) => {
      const updated = applyPatch(items);
      if (patch.featured === undefined) return updated;
      if (patch.featured === false) return updated.filter((item) => item.offerId !== offerId);
      return updated;
    });
    setLocalHiddenItems((items) => {
      const updated = applyPatch(items);
      if (patch.visible === undefined) return updated;
      if (patch.visible === true) return updated.filter((item) => item.offerId !== offerId);
      return updated;
    });
  }

  async function selectForEdit(item: AdminEditorOfferItem) {
    setActiveOffer(itemToEditableOffer(item));
    setStatus(null);
    window.history.replaceState(
      null,
      "",
      `/admin?sekce=nabidky&offerId=${encodeURIComponent(item.offerId)}#editor-detail`,
    );
    requestAnimationFrame(() => {
      document.getElementById("editor-detail")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    try {
      await reloadOfferDetail(item.offerId);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Detail produktu se nepodarilo nacist.");
    }
  }

  async function batchSetPlaceholder() {
    setSaving(true);
    setStatus(null);
    try {
      for (const offerId of selectedBatchIds) {
        const row = source.find((item) => item.offerId === offerId);
        if (!row) continue;
        const response = await fetch("/api/admin/offer-override", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            offerId,
            entityKey: row.entityKey,
            imageUrl: "",
          }),
        });
        if (!response.ok) throw new Error(`Batch selhal u offer_id ${offerId}.`);
      }
      setStatus(`Batch placeholder hotovo: ${selectedBatchIds.length}`);
      for (const offerId of selectedBatchIds) updateLocalOffer(offerId, { imageUrl: null });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Batch akce selhala.");
    } finally {
      setSaving(false);
    }
  }

  async function batchHideFromHomepage() {
    setSaving(true);
    setStatus(null);
    try {
      for (const offerId of selectedBatchIds) {
        const row = source.find((item) => item.offerId === offerId);
        if (!row) continue;
        const response = await fetch("/api/admin/offer-override", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            offerId,
            entityKey: row.entityKey,
            visible: false,
          }),
        });
        if (!response.ok) throw new Error(`Batch selhal u offer_id ${offerId}.`);
      }
      setStatus(`Batch hide hotovo: ${selectedBatchIds.length}`);
      for (const offerId of selectedBatchIds) updateLocalOffer(offerId, { visible: false });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Batch akce selhala.");
    } finally {
      setSaving(false);
    }
  }

  async function batchMarkResolved() {
    setSelectedBatchIds([]);
    setStatus("Polozky oznaceny jako vyresene v aktualnim filtru.");
  }

  const pageSize = 30;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safeListPage = Math.min(listPage, pageCount);
  const filteredForDisplay = filtered.slice(
    (safeListPage - 1) * pageSize,
    safeListPage * pageSize,
  );
  const selectedImageUrl = usableImageUrl(imageUrl);

  function loadImagePicker() {
    if (!activeOffer) return;
    setImagePickerOpen(true);
    void refreshImagePickerItems(activeOffer.offerId);
  }

  function selectImagePickerItem(item: ImagePickerItem) {
    setImageUrl(item.imageUrl);
    setAltText((current) => current || item.altText || imageDisplayName(item));
    setHideImage(false);
    setImagePickerOpen(false);
    setStatus('Obrazek vybran. Pro ulozeni na kartu klikni „Ulozit obrazek karty“ (tabulka offer_image_overrides).');
  }

  async function saveCardImageOverride() {
    if (!activeOffer) return;
    const url = usableImageUrl(imageUrl);
    if (!url) {
      setStatus("Vyber platny https obrazek (našeptávač nebo ruční URL), pak uloz jako obrazek karty.");
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const body: Record<string, unknown> = {
        scope: cardImageScope,
        imageUrl: url,
        imageAlt: altText.trim() || null,
        hideImage: false,
        source: "admin_editor_card_image",
      };
      if (cardImageScope === "offer") {
        body.offerId = activeOffer.offerId;
      } else if (cardImageScope === "entity") {
        const ek = activeOffer.entityKey;
        if (!ek) throw new Error("Chybí entity_key — nelze uložit scope „entity“.");
        body.entityKey = ek;
      } else {
        const pt = activeOffer.productTypeKey;
        if (!pt) throw new Error("Nelze odvodit product_type — scope „product_type“ není k dispozici.");
        body.productTypeKey = pt;
      }
      const res = await fetch("/api/admin/images/override", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Ulozeni obrazku selhalo.");
      const refreshed = await reloadOfferDetail(activeOffer.offerId);
      updateLocalOffer(activeOffer.offerId, {
        imageUrl: refreshed.imageUrl,
      });
      setStatus("Obrazek karty ulozen (offer_image_overrides).");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ulozeni obrazku selhalo.");
    } finally {
      setSaving(false);
    }
  }

  async function removeCardImageOverride() {
    if (!activeOffer) return;
    setSaving(true);
    setStatus(null);
    try {
      const body: Record<string, unknown> = {
        scope: cardImageScope,
        hideImage: true,
        imageUrl: null,
        imageAlt: altText.trim() || null,
        source: "admin_editor_hide_card_image",
      };
      if (cardImageScope === "offer") {
        body.offerId = activeOffer.offerId;
      } else if (cardImageScope === "entity") {
        const ek = activeOffer.entityKey;
        if (!ek) throw new Error("Chybí entity_key.");
        body.entityKey = ek;
      } else {
        const pt = activeOffer.productTypeKey;
        if (!pt) throw new Error("Chybí product_type.");
        body.productTypeKey = pt;
      }
      const res = await fetch("/api/admin/images/override", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Skryti obrazku selhalo.");
      const refreshed = await reloadOfferDetail(activeOffer.offerId);
      setHideImage(Boolean(refreshed.hideImage));
      setImageUrl(refreshed.imageUrl ?? "");
      updateLocalOffer(activeOffer.offerId, { imageUrl: refreshed.imageUrl });
      setStatus("Obrazek karty skryt (offer_image_overrides).");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Skryti obrazku selhalo.");
    } finally {
      setSaving(false);
    }
  }

  async function revertCardImageOverride() {
    if (!activeOffer) return;
    setSaving(true);
    setStatus(null);
    try {
      const sp = new URLSearchParams({ scope: cardImageScope });
      if (cardImageScope === "offer") sp.set("offerId", activeOffer.offerId);
      else if (cardImageScope === "entity") {
        const ek = activeOffer.entityKey;
        if (!ek) throw new Error("Chybí entity_key.");
        sp.set("entityKey", ek);
      } else {
        const pt = activeOffer.productTypeKey;
        if (!pt) throw new Error("Chybí product_type.");
        sp.set("productTypeKey", pt);
      }
      const res = await fetch(`/api/admin/images/override?${sp.toString()}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Navrat automatickeho obrazku selhal.");
      const refreshed = await reloadOfferDetail(activeOffer.offerId);
      updateLocalOffer(activeOffer.offerId, {
        imageUrl: refreshed.imageUrl,
      });
      setStatus("Navrat na automaticky obrazek hotovy.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Navrat automatickeho obrazku selhal.");
    } finally {
      setSaving(false);
    }
  }

  async function saveOverride() {
    if (!activeOffer) return;
    setSaving(true);
    setStatus(null);
    try {
      let extraPayload: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(extraPayloadJson.trim() || "{}") as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          extraPayload = parsed as Record<string, unknown>;
        } else {
          throw new Error("Pokrocily JSON musi byt objekt.");
        }
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : "Pokrocily JSON neni platny.");
      }

      const response = await fetch("/api/admin/offer-override", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          offerId: activeOffer.offerId,
          entityKey: activeOffer.entityKey ?? `offer:${activeOffer.offerId}`,
          title,
          storeLabel,
          price,
          originalPrice,
          loyaltyPrice,
          badge,
          cardHint,
          featured,
          manualRank,
          visible,
          category,
          subcategory,
          hasLoyaltyCardPrice: hasCard,
          unitPriceValue,
          unitPriceUnit,
          packQuantity,
          packUnit,
          packUnitQuantity,
          validFrom,
          validTo,
          seoTitle,
          seoDescription,
          seoKeywords,
          searchKeywords,
          matchingKeyOverride,
          matchingExplanation,
          extraPayload,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; offer?: OfferAdminOverrideDetail | null }
        | null;
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.error ?? "Ulozeni override selhalo.");
      }
      const refreshedFromPayload = payload.offer;
      if (!refreshedFromPayload) {
        throw new Error("Server nevratil detail nabidky.");
      }
      setActiveOffer(detailToEditableOffer(refreshedFromPayload));
      updateLocalOffer(activeOffer.offerId, {
        title: refreshedFromPayload.title,
        imageUrl: refreshedFromPayload.imageUrl,
        price: refreshedFromPayload.price,
        badge: refreshedFromPayload.badge,
        featured: refreshedFromPayload.featured,
        visible: refreshedFromPayload.visible,
        category: refreshedFromPayload.category,
        subcategory: refreshedFromPayload.subcategory,
        hasCardPrice: refreshedFromPayload.hasLoyaltyCardPrice,
      });
      setStatus(
        "Změna byla uložena a zveřejněna. Veřejný feed nyní používá stejnou publikační vrstvu — obnovte homepage (F5), ať vidíte výsledek mimo React state.",
      );
      router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ulozeni override selhalo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 18 }} data-cms-mode={cmsMode || undefined}>
      {!cmsMode ? <section style={{ display: "grid", gap: 10, padding: 14, border: "1px solid #e2e8f0", borderRadius: 12, background: "#fff" }}>
        <strong>Homepage preview datasource check</strong>
        <div>admin preview feed count: {homepagePreviewCount}</div>
        <div>public homepage feed count: {publicHomepageCount}</div>
      </section> : null}

      <section style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {(cmsMode
          ? (["real", "homepage", "missing-images", "featured", "hidden"] as TabId[])
          : (["real", "homepage", "missing-images", "featured", "hidden", "debug"] as TabId[])
        ).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setTab(item);
              setListPage(1);
              setHomepageOnly(false);
            }}
            style={{
              border: "1px solid #cbd5e1",
              background: tab === item ? "#1d4ed8" : "#fff",
              color: tab === item ? "#fff" : "#0f172a",
              borderRadius: 10,
              padding: "8px 12px",
            }}
          >
            {tabLabel(item)} ({
              item === "real" ? localRealItems.length
                : item === "homepage" ? localHomepageItems.length
                  : item === "missing-images" ? localMissingImageItems.length
                    : item === "featured" ? localFeaturedItems.length
                      : item === "hidden" ? localHiddenItems.length
                        : localDebugItems.length
            })
          </button>
        ))}
      </section>

      {activeOffer ? (
        <section id="editor-detail" style={{ display: "grid", gap: 10, border: "2px solid #2563eb", borderRadius: 12, padding: 14, background: "#fff" }}>
          <strong>Detail editace: {activeOffer.offerId}</strong>
          <div>entity_key: {activeOffer.entityKey ?? "-"}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <label>Nazev<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
            <label>Obchod label<input value={storeLabel} onChange={(event) => setStoreLabel(event.target.value)} /></label>
            <label>Kategorie<input value={category} onChange={(event) => setCategory(event.target.value)} /></label>
            <label>Podkategorie<input value={subcategory} onChange={(event) => setSubcategory(event.target.value)} /></label>
            <label>Cena<input value={price} onChange={(event) => setPrice(event.target.value)} /></label>
            <label>Puvodni cena<input value={originalPrice} onChange={(event) => setOriginalPrice(event.target.value)} /></label>
            <label>Cena s kartou<input value={loyaltyPrice} onChange={(event) => setLoyaltyPrice(event.target.value)} /></label>
            <label>Jednotkova cena<input value={unitPriceValue} onChange={(event) => setUnitPriceValue(event.target.value)} /></label>
            <label>Jednotka<input value={unitPriceUnit} onChange={(event) => setUnitPriceUnit(event.target.value)} /></label>
            <label>Mnozstvi baleni<input value={packQuantity} onChange={(event) => setPackQuantity(event.target.value)} /></label>
            <label>Jednotka baleni<input value={packUnit} onChange={(event) => setPackUnit(event.target.value)} /></label>
            <label>Zakladni mnozstvi<input value={packUnitQuantity} onChange={(event) => setPackUnitQuantity(event.target.value)} /></label>
            <label>Platnost od<input value={validFrom} onChange={(event) => setValidFrom(event.target.value)} /></label>
            <label>Platnost do<input value={validTo} onChange={(event) => setValidTo(event.target.value)} /></label>
            <label>Badge<input value={badge} onChange={(event) => setBadge(event.target.value)} /></label>
            <label>Card hint<input value={cardHint} onChange={(event) => setCardHint(event.target.value)} /></label>
            <label>Manual rank<input value={manualRank} onChange={(event) => setManualRank(event.target.value)} /></label>
            <div style={{ display: "grid", gap: 8 }}>
              <strong>Obrazek</strong>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <AdminOfferThumb imageUrl={selectedImageUrl} title={title} hidden={hideImage} />
                <div style={{ display: "grid", gap: 6, minWidth: 0, flex: 1 }}>
                  <input
                    value={imagePickerQuery}
                    onChange={(event) => {
                      setImagePickerQuery(event.target.value);
                      if (!imagePickerOpen) void loadImagePicker();
                    }}
                    onFocus={() => {
                      if (!imagePickerOpen) void loadImagePicker();
                    }}
                    placeholder="Rucne hledat v product-types..."
                  />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, color: "#64748b" }}>
                      {selectedImageUrl
                        ? "Vybraný náhled — ulož ho jako obrázek karty (sekce níže)."
                        : "Bez obrázku na kartě se použije automatika / fallback."}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageUrl("");
                        setImagePickerQuery("");
                      }}
                    >
                      Odebrat obrazek
                    </button>
                  </div>
                </div>
              </div>
              <details>
                <summary>Pokrocile: rucni URL</summary>
                <input value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} />
              </details>
              <details>
                <summary>Debug: aktualni URL</summary>
                <div style={{ fontSize: 12, color: "#64748b", wordBreak: "break-all" }}>
                  {imageUrl.trim() ? imageUrl : "Zadna URL"}
                </div>
                {isPlaceholderImageUrl(imageUrl) ? (
                  <div style={{ fontSize: 12, color: "#b45309" }}>
                    Placeholder URL se bere jako zadny skutecny obrazek.
                  </div>
                ) : null}
              </details>
            </div>
            <label>Alt text<input value={altText} onChange={(event) => setAltText(event.target.value)} /></label>

            <div style={{ border: "1px solid #bae6fd", borderRadius: 10, padding: 12, background: "#f0f9ff", display: "grid", gap: 10 }}>
              <strong>Obrázek na kartě → tabulka offer_image_overrides</strong>
              <div style={{ fontSize: 13, color: "#0369a1", lineHeight: 1.45 }}>
                Jedna stránka editoru: název a ceny ukládá „Uložit override“, obrázek výhradně přes tlačítka zde (na produkci např. setrik.cz/admin/editor — stejná URL jako lokálně, jen doména).
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input type="radio" name="cardImageScope" checked={cardImageScope === "offer"} onChange={() => setCardImageScope("offer")} />
                  Jen tento offer_id
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="radio"
                    name="cardImageScope"
                    checked={cardImageScope === "entity"}
                    onChange={() => setCardImageScope("entity")}
                    disabled={!activeOffer.entityKey}
                  />
                  Stejná entity_key {!activeOffer.entityKey ? "(chybí)" : ""}
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="radio"
                    name="cardImageScope"
                    checked={cardImageScope === "product_type"}
                    onChange={() => setCardImageScope("product_type")}
                    disabled={!activeOffer.productTypeKey}
                  />
                  Product type {!activeOffer.productTypeKey ? "(nelze odvodit)" : ""}
                </label>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => void saveCardImageOverride()} disabled={saving}>
                  Uložit obrázek karty
                </button>
                <button type="button" onClick={() => void removeCardImageOverride()} disabled={saving}>
                  Odebrat obrázek karty
                </button>
                <button type="button" onClick={() => void revertCardImageOverride()} disabled={saving}>
                  Vrátit automatický obrázek
                </button>
              </div>
            </div>

            <label>SEO title<input value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} /></label>
            <label>SEO keywords<input value={seoKeywords} onChange={(event) => setSeoKeywords(event.target.value)} /></label>
            <label>Search keywords<input value={searchKeywords} onChange={(event) => setSearchKeywords(event.target.value)} /></label>
            <label>Matching key<input value={matchingKeyOverride} onChange={(event) => setMatchingKeyOverride(event.target.value)} /></label>
          </div>
          <label>SEO description<textarea value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} rows={3} /></label>
          <label>Matching explanation<textarea value={matchingExplanation} onChange={(event) => setMatchingExplanation(event.target.value)} rows={3} /></label>
          <label>Pokrocily JSON override<textarea value={extraPayloadJson} onChange={(event) => setExtraPayloadJson(event.target.value)} rows={10} spellCheck={false} /></label>
          <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={hasCard} onChange={(event) => setHasCard(event.target.checked)} />Zakaznicka karta</label>
          <label style={{ display: "flex", gap: 8 }}>
            <input type="checkbox" checked={hideImage} onChange={(event) => setHideImage(event.target.checked)} />
            Skryt v náhledu (trvale na kartě přes „Odebrat obrázek karty“)
          </label>
          <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} />Topovani</label>
          <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />Visible</label>
          <button type="button" onClick={() => void saveOverride()} disabled={saving}>
            {saving ? "Ukládám..." : "Uložit a zveřejnit"}
          </button>
          {status ? <div role="status">{status}</div> : null}
          {imagePickerOpen ? (
            <div style={{ border: "1px solid #cbd5e1", borderRadius: 12, padding: 12, display: "grid", gap: 10, background: "#f8fafc" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <strong>Vyber obrazku</strong>
                <button type="button" onClick={() => setImagePickerOpen(false)}>Zavrit</button>
              </div>
              {recommendedImagePickerItems.length === 0 ? (
                <div style={{ border: "1px solid #fde68a", borderRadius: 8, padding: 10, background: "#fffbeb", color: "#92400e" }}>
                  {imagePickerNotice ?? "Nenalezen jistý match. Vyber obrázek ručně."}
                </div>
              ) : null}
              <input
                value={imagePickerQuery}
                onChange={(event) => setImagePickerQuery(event.target.value)}
                aria-label="Rucni hledani obrazku"
                placeholder="Uprav dotaz: brok, cola, rybi, ban, chips, ja..."
              />
              {imagePickerLoading ? <div>Nacitam obrazky...</div> : null}
              {imagePickerError ? <div style={{ color: "#b91c1c" }}>{imagePickerError}</div> : null}
              {recommendedImagePickerItems.length > 0 ? (
                <section style={{ display: "grid", gap: 6 }}>
                  <strong>A) Doporucene obrazky pro produkt</strong>
                  <div style={{ display: "grid", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                    {recommendedImagePickerItems.slice(0, 8).map((item) => (
                      <div key={item.id} style={{ border: "1px solid #e2e8f0", borderRadius: 8, background: "#fff", padding: 8, display: "grid", gridTemplateColumns: "96px 1fr auto", gap: 10, alignItems: "center" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.imageUrl} alt={item.altText} style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8, background: "#f1f5f9" }} />
                        <div style={{ minWidth: 0 }}>
                          <strong>{imageDisplayName(item)}</strong>
                          <div style={{ fontSize: 12, color: "#64748b", wordBreak: "break-word" }}>{item.storageKey}</div>
                          <div style={{ fontSize: 11, color: "#64748b" }}>
                            {item.reasons.length > 0 ? item.reasons.join(", ") : item.source}
                          </div>
                        </div>
                        <button type="button" onClick={() => selectImagePickerItem(item)}>Pouzit</button>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
              <section style={{ display: "grid", gap: 6 }}>
                <strong>B) Rucni hledani v celem bucketu product-types</strong>
                {filteredImagePickerItems.broadened ? (
                  <div style={{ color: "#64748b" }}>
                    Pro tento dotaz neni presna shoda. Zobrazuji slabsi kandidaty a sirsi vysledky.
                  </div>
                ) : null}
                {!imagePickerLoading && filteredImagePickerItems.items.length === 0 ? (
                  <div style={{ color: "#64748b" }}>
                    V product-types zatim nejsou zadne obrazky. Pouzij pokrocile rucni URL, nebo nejdrive nahraj asset.
                  </div>
                ) : null}
                <div style={{ display: "grid", gap: 6, maxHeight: 360, overflowY: "auto" }}>
                  {filteredImagePickerItems.items.map((item) => (
                    <div key={item.id} style={{ border: "1px solid #e2e8f0", borderRadius: 8, background: "#fff", padding: 8, display: "grid", gridTemplateColumns: "96px 1fr auto", gap: 10, alignItems: "center" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.imageUrl} alt={item.altText} style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8, background: "#f1f5f9" }} />
                      <div style={{ minWidth: 0 }}>
                        <strong>{imageDisplayName(item)}</strong>
                        <div style={{ fontSize: 12, color: "#64748b", wordBreak: "break-word" }}>{item.storageKey}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          {item.canonicalType ? `canonical_type: ${item.canonicalType}` : item.source}
                        </div>
                      </div>
                      <button type="button" onClick={() => selectImagePickerItem(item)}>Pouzit</button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </section>
      ) : null}

      <section style={{ display: "grid", gap: 8 }}>
        <div style={{ color: "#475569", fontSize: 13 }}>
          Celkem v katalogu: <strong>{localRealItems.length}</strong> · v tomto pohledu: <strong>{filtered.length}</strong>
          {filtered.length > pageSize ? ` · stránka ${safeListPage} z ${pageCount}` : ""}
        </div>
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setListPage(1);
          }}
          placeholder="Vyhledat produkt, offer_id, obchod..."
          style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #cbd5e1" }}
        />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <label>
            Kategorie
            <select value={categoryFilter} onChange={(event) => {
              setCategoryFilter(event.target.value);
              setListPage(1);
            }}>
              <option value="">Všechny</option>
              {categoryOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={homepageOnly} onChange={(event) => {
              setHomepageOnly(event.target.checked);
              setListPage(1);
            }} />
            Pouze nabídky na homepage
          </label>
        </div>
        {tab === "missing-images" ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={batchSetPlaceholder} disabled={saving || selectedBatchIds.length === 0}>
              Batch: nastavit category placeholder
            </button>
            <button type="button" onClick={batchHideFromHomepage} disabled={saving || selectedBatchIds.length === 0}>
              Batch: skryt z homepage
            </button>
            <button type="button" onClick={batchMarkResolved} disabled={selectedBatchIds.length === 0}>
              Batch: oznacit jako vyresene
            </button>
            <span>Vybrano: {selectedBatchIds.length}</span>
          </div>
        ) : null}
        <div style={{ display: "grid", gap: 8 }}>
          {filteredForDisplay.map((item) => (
            <div
              key={item.offerId}
              style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 10, background: "#fff", display: "grid", gridTemplateColumns: "80px 1fr auto", gap: 12, alignItems: "center" }}
            >
              <AdminOfferThumb imageUrl={item.imageUrl} title={item.title} />
              <div style={{ display: "grid", gap: 2 }}>
                <strong>{item.title}</strong>
                <div>offer_id: {item.offerId}</div>
                <div>obchod: {item.store || "—"}</div>
                <div>
                  cena:{" "}
                  {item.price != null
                    ? `${item.price.toLocaleString("cs-CZ")} Kč`
                    : "— (zadejte v Upravit a uložte; prázdné pole už nemaže uloženou cenu)"}
                </div>
                <div>stav: {item.visible ? "zobrazená" : "skrytá"}</div>
                <div>source: {item.source}</div>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {tab === "missing-images" ? (
                  <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input
                      type="checkbox"
                      checked={selectedBatchIds.includes(item.offerId)}
                      onChange={(event) => toggleBatch(item.offerId, event.target.checked)}
                    />
                    Batch
                  </label>
                ) : null}
                <button type="button" onClick={() => selectForEdit(item)} style={{ border: "1px solid #2563eb", color: "#1d4ed8", borderRadius: 8, padding: "8px 10px", background: "#fff" }}>
                  Upravit
                </button>
              </div>
            </div>
          ))}
        </div>
        {filtered.length > pageSize ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 8 }}>
            <button
              type="button"
              disabled={safeListPage <= 1}
              onClick={() => setListPage((page) => Math.max(1, page - 1))}
            >
              Předchozí
            </button>
            <span>Stránka {safeListPage} z {pageCount}</span>
            <button
              type="button"
              disabled={safeListPage >= pageCount}
              onClick={() => setListPage((page) => Math.min(pageCount, page + 1))}
            >
              Další
            </button>
          </div>
        ) : null}
      </section>

    </div>
  );
}
