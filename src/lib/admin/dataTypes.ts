export type AdminOfferListRow = {
  id: string;
  title: string;
  storeId: string | null;
  category: string | null;
  price: number | null;
  active: boolean | null;
  validTo: string | null;
};

export type AdminProductListRow = {
  id: string;
  title: string;
  familyKey: string | null;
  brand: string | null;
  category: string | null;
  storeId: string | null;
};

export type AdminStoreListRow = {
  id: string;
  retailerId: string;
  name: string | null;
  city: string | null;
  address: string | null;
  active: boolean | null;
};

export type AdminCategoryListRow = {
  id: string;
  category: string;
  offerCount: number;
};

export type AdminUserListRow = {
  id: string;
  email: string | null;
  createdAt: string | null;
};

export type AdminAuditListRow = {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  occurredAt: string;
  endpoint: string | null;
  status: number | null;
  before: unknown;
  after: unknown;
};
