/**
 * Catalog DTO for the admin editor. Safe to import from client components.
 * The live catalog is loaded server-side by `loadAdminEditorData` and served
 * only through `/api/admin/editor-data` after `requireAdminApi`.
 */

export type AdminEditorOfferItem = {
  offerId: string;
  entityKey: string | null;
  title: string;
  store: string;
  price: number | null;
  imageUrl: string | null;
  badge: string;
  source: string;
  visible: boolean;
  featured: boolean;
  hasCardPrice: boolean;
  category: string | null;
  subcategory: string | null;
  isTestData: boolean;
};

export type AdminEditorData = {
  homepageItems: AdminEditorOfferItem[];
  realItems: AdminEditorOfferItem[];
  debugItems: AdminEditorOfferItem[];
  missingImageItems: AdminEditorOfferItem[];
  featuredItems: AdminEditorOfferItem[];
  hiddenItems: AdminEditorOfferItem[];
  homepagePreviewCount: number;
  publicHomepageCount: number;
  homepageOrderUpdatedAt: string | null;
  homepageOrderHasDraft: boolean;
};

export function emptyAdminEditorData(): AdminEditorData {
  return {
    homepageItems: [],
    realItems: [],
    debugItems: [],
    missingImageItems: [],
    featuredItems: [],
    hiddenItems: [],
    homepagePreviewCount: 0,
    publicHomepageCount: 0,
    homepageOrderUpdatedAt: null,
    homepageOrderHasDraft: false,
  };
}
