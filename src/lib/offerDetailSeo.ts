import type { Metadata } from "next";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";

type JsonLdRecord = Record<string, unknown>;

export type OfferDetailStructuredData = {
  breadcrumb: JsonLdRecord;
  product: JsonLdRecord;
};

export function offerDetailSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  try {
    return new URL(configured || "http://localhost:3000").origin;
  } catch {
    return "http://localhost:3000";
  }
}

function absoluteUrl(path: string): string {
  return new URL(path, `${offerDetailSiteOrigin()}/`).toString();
}

function offerDetailTitle(vm: OfferDetailViewModel): string {
  return `${vm.identity.name}${vm.identity.packaging ? ` ${vm.identity.packaging}` : ""} – ${vm.identity.storeName}`;
}

function offerDetailDescription(vm: OfferDetailViewModel): string {
  return `Detail konkrétní nabídky ${vm.identity.name} v obchodě ${vm.identity.storeName}.`;
}

export function buildOfferDetailMetadata(
  vm: OfferDetailViewModel,
  expired: boolean,
): Metadata {
  const title = offerDetailTitle(vm);
  const description = offerDetailDescription(vm);
  const image =
    vm.identity.imageUrl && vm.identity.imageConfidence === "exact"
    ? [
        {
          url: vm.identity.imageUrl,
          alt: `${vm.identity.name}${vm.identity.packaging ? ` ${vm.identity.packaging}` : ""}`,
        },
      ]
    : undefined;

  return {
    title,
    description,
    alternates: { canonical: vm.identity.canonicalPath },
    openGraph: {
      type: "website",
      locale: "cs_CZ",
      url: vm.identity.canonicalPath,
      title,
      description,
      ...(image ? { images: image } : {}),
    },
    robots: expired
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export function buildOfferDetailStructuredData(
  vm: OfferDetailViewModel,
): OfferDetailStructuredData {
  const canonicalUrl = absoluteUrl(vm.identity.canonicalPath);
  const breadcrumb: JsonLdRecord = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Domů",
        item: absoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Akce dnes",
        item: absoluteUrl("/hledani"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${vm.identity.name}${vm.identity.packaging ? ` ${vm.identity.packaging}` : ""}`,
        item: canonicalUrl,
      },
    ],
  };

  const product: JsonLdRecord = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: vm.identity.name,
    ...(vm.identity.imageUrl && vm.identity.imageConfidence === "exact"
      ? { image: [vm.identity.imageUrl] }
      : {}),
    ...(vm.identity.brand
      ? { brand: { "@type": "Brand", name: vm.identity.brand } }
      : {}),
    ...(vm.pricing.mainPriceKc != null
      ? {
          offers: {
            "@type": "Offer",
            url: canonicalUrl,
            price: vm.pricing.mainPriceKc.toFixed(2),
            priceCurrency: "CZK",
            ...(vm.validity.status === "active" && vm.validity.validTo
              ? { priceValidUntil: vm.validity.validTo }
              : {}),
          },
        }
      : {}),
  };

  return { breadcrumb, product };
}

export function serializeJsonLd(value: JsonLdRecord): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
