import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadActiveLeafletById, loadActiveOffersForLeaflet } from "@/lib/loadActiveLeaflets";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { offerDetailPath, buildOfferSlug } from "@/lib/offerSlug";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import type { OfferRow } from "@/lib/offerDisplay";
import { notFound } from "next/navigation";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadActiveLeafletById, loadActiveOffersForLeaflet } from "@/lib/loadActiveLeaflets";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { offerDetailPath, buildOfferSlug } from "@/lib/offerSlug";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import type { OfferRow } from "@/lib/offerDisplay";
import { LeafletDetailView } from "./LeafletDetailView";

type PageProps = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";
export const revalidate = 0;

function mapLeafletOffers(rows: unknown[]): Array<{
  id: string;
  name: string;
  href: string;
  storeName: string;
}> {
  const offers: Array<{ id: string; name: string; href: string; storeName: string }> = [];
  for (const row of rows) {
    if (typeof row !== "object" || row == null) continue;
    const record = row as Record<string, unknown>;
    const id = normalizeDatabaseOfferId(record.id);
    if (!id) continue;
    const offer = { ...record, id } as unknown as OfferRow;
    const name = String(
      record.extracted_name ?? record.product_name ?? record.normalized_name ?? "Nabídka",
    );
    offers.push({
      id,
      name,
      href: offerDetailPath(buildOfferSlug(offer)),
      storeName: formatStoreDisplayName(String(record.store_id ?? "")),
    });
  }
  return offers;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();
  const loaded = await loadActiveLeafletById(id);
  if (loaded.kind === "unavailable") {
    return { title: "Leták se nepodařilo načíst | Šetřík" };
  }
  if (loaded.kind === "not_found") notFound();
  return {
    title: { absolute: `${loaded.leaflet.title} | Šetřík` },
    description: `Aktuální leták ${loaded.leaflet.retailerName}, platnost ${loaded.leaflet.validLabel}.`,
    alternates: { canonical: loaded.leaflet.href },
  };
}

export default async function LeafletDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();

  const loaded = await loadActiveLeafletById(id);
  if (loaded.kind === "unavailable") {
    throw new Error(`LEAFLET_DETAIL_LOAD_FAILED:${loaded.error}`);
  }
  if (loaded.kind === "not_found") notFound();

  const offerRows = await loadActiveOffersForLeaflet(id);
  const offers = mapLeafletOffers(offerRows);

  return <LeafletDetailView leaflet={loaded.leaflet} offers={offers} />;
}
