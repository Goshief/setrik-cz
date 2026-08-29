"use client";

import Link from "next/link";
import { AdminRemoteTable } from "@/components/admin/ui/AdminRemoteTable";
import type {
  AdminAuditListRow,
  AdminCategoryListRow,
  AdminOfferListRow,
  AdminProductListRow,
  AdminStoreListRow,
  AdminUserListRow,
} from "@/lib/admin/dataTypes";

export function AdminOffersTable() {
  return (
    <AdminRemoteTable<AdminOfferListRow>
      endpoint="/api/admin/data/offers"
      defaultSort="id"
      searchPlaceholder="Hledat název, obchod nebo kategorii"
      columns={[
        { id: "id", header: "ID", sortable: true, render: (row) => row.id },
        { id: "title", header: "Název", sortable: true, render: (row) => row.title },
        { id: "store", header: "Obchod", sortable: true, render: (row) => row.storeId ?? "—" },
        { id: "category", header: "Kategorie", sortable: true, render: (row) => row.category ?? "—" },
        {
          id: "price",
          header: "Cena",
          sortable: true,
          render: (row) => (row.price == null ? "—" : `${row.price.toLocaleString("cs-CZ")} Kč`),
        },
        {
          id: "status",
          header: "Stav",
          render: (row) => (row.active == null ? "—" : row.active ? "Aktivní" : "Neaktivní"),
        },
        {
          id: "edit",
          header: "Akce",
          render: (row) => (
            <Link href={`/admin/content?sekce=nabidky&offerId=${encodeURIComponent(row.id)}`}>Upravit</Link>
          ),
        },
      ]}
    />
  );
}

export function AdminProductsTable() {
  return (
    <AdminRemoteTable<AdminProductListRow>
      endpoint="/api/admin/data/products"
      defaultSort="family"
      searchPlaceholder="Hledat produkt, značku nebo kategorii"
      columns={[
        { id: "family", header: "Family key", sortable: true, render: (row) => row.familyKey },
        { id: "title", header: "Název", sortable: true, render: (row) => row.title },
        { id: "brand", header: "Značka", sortable: true, render: (row) => row.brand ?? "—" },
        { id: "category", header: "Kategorie", sortable: true, render: (row) => row.category ?? "—" },
        { id: "count", header: "Nabídky", sortable: true, render: (row) => row.offerCount },
        { id: "stores", header: "Obchody", render: (row) => row.storeCount },
        {
          id: "edit",
          header: "Akce",
          render: (row) => (
            <Link href={`/admin/content?sekce=nabidky&offerId=${encodeURIComponent(row.representativeOfferId)}`}>
              Otevřít nabídku
            </Link>
          ),
        },
      ]}
    />
  );
}

export function AdminStoresTable() {
  return (
    <AdminRemoteTable<AdminStoreListRow>
      endpoint="/api/admin/data/stores"
      defaultSort="id"
      searchPlaceholder="Hledat pobočku, město nebo řetězec"
      extraFilters={[
        {
          id: "active",
          label: "Stav",
          options: [
            { value: "true", label: "Aktivní" },
            { value: "false", label: "Neaktivní" },
          ],
        },
      ]}
      columns={[
        { id: "id", header: "ID", sortable: true, render: (row) => row.id },
        { id: "retailer", header: "Řetězec", sortable: true, render: (row) => row.retailerId || "—" },
        { id: "name", header: "Název", sortable: true, render: (row) => row.name ?? "—" },
        { id: "city", header: "Město", sortable: true, render: (row) => row.city ?? "—" },
        { id: "address", header: "Adresa", render: (row) => row.address ?? "—" },
        {
          id: "status",
          header: "Stav",
          render: (row) => (row.active == null ? "—" : row.active ? "Aktivní" : "Neaktivní"),
        },
      ]}
    />
  );
}

export function AdminCategoriesTable() {
  return (
    <AdminRemoteTable<AdminCategoryListRow>
      endpoint="/api/admin/data/categories"
      defaultSort="category"
      searchPlaceholder="Hledat kategorii"
      columns={[
        { id: "category", header: "Kategorie", sortable: true, render: (row) => row.category },
        { id: "count", header: "Nabídky", sortable: true, render: (row) => row.offerCount },
      ]}
    />
  );
}

export function AdminUsersTable() {
  return (
    <AdminRemoteTable<AdminUserListRow>
      endpoint="/api/admin/admin-users"
      defaultSort="created_at"
      searchPlaceholder="Hledat e-mail"
      columns={[
        { id: "id", header: "User ID", render: (row) => row.id },
        { id: "email", header: "E-mail", render: (row) => row.email ?? "—" },
        { id: "createdAt", header: "Vytvořeno", sortable: true, render: (row) => row.createdAt ?? "—" },
      ]}
    />
  );
}

export function AdminAuditTable() {
  return (
    <AdminRemoteTable<AdminAuditListRow>
      endpoint="/api/admin/audit-log"
      defaultSort="created_at"
      searchPlaceholder="Filtrovat podle URL parametrů"
      columns={[
        { id: "occurredAt", header: "Čas", sortable: true, render: (row) => row.occurredAt || "—" },
        { id: "actor", header: "Actor", render: (row) => row.actor },
        { id: "action", header: "Action", render: (row) => row.action },
        { id: "entityType", header: "Entity", render: (row) => row.entityType || "—" },
        { id: "entityId", header: "ID", render: (row) => row.entityId || "—" },
        { id: "endpoint", header: "Endpoint", render: (row) => row.endpoint ?? "—" },
      ]}
    />
  );
}
