import {
  RECOVERED_SUPABASE_PUBLISHABLE_KEY,
  RECOVERED_SUPABASE_URL,
  WORKER_DEV_ORIGIN,
} from "@/lib/recoveredProject";

export {
  RECOVERED_SUPABASE_PUBLISHABLE_KEY,
  RECOVERED_SUPABASE_URL,
  WORKER_DEV_ORIGIN,
};

export const RECOVERY_PIPELINE_NOTE = "recovery_seed_20260916";
export const RECOVERY_VALID_FROM = "2026-09-15";
export const RECOVERY_VALID_TO = "2026-10-12";

const PUBLIC_IMAGE = {
  dairy: `${WORKER_DEV_ORIGIN}/product-types/butter.png`,
  cheese: `${WORKER_DEV_ORIGIN}/product-types/cheese.png`,
  other: `${WORKER_DEV_ORIGIN}/placeholder.png`,
} as const;

export const RECOVERY_OFFER_ID_BASE = 900001;

export type RecoveryBranch = {
  id: string;
  retailer_id: string;
  external_id: string;
  branch_name: string;
  address_line: string;
  city: string;
  postal_code: string;
  latitude: number;
  longitude: number;
  is_active: true;
};

export type RecoveryLeaflet = {
  id: string;
  retailer_id: string;
  storage_bucket: "leaflet-intake";
  storage_path: string;
  filename: string;
  internal_leaflet_key: string;
  valid_from: string;
  valid_to: string;
  page_count: number;
  processing_status: "completed";
};

export type RecoveryOffer = {
  store_id: string;
  leaflet_id: string;
  source_type: "leaflet";
  extracted_name: string;
  normalized_name: string;
  brand: string;
  category: string;
  subcategory: string;
  price_total: number;
  price_standard: number | null;
  currency: "CZK";
  pack_qty: number;
  pack_unit: string;
  unit_base: string;
  unit_base_qty: number;
  unit_price_value: number;
  unit_price_unit: string;
  promo_type: string | null;
  product_family_key: string;
  comparable_group_key: string;
  image_key: string;
  image_url: string;
  review_status: "approved";
  valid_from: string;
  valid_to: string;
  pipeline_note: string;
};

export const RECOVERY_LEAFLETS: RecoveryLeaflet[] = [
  leaflet("lidl", 1),
  leaflet("kaufland", 2),
  leaflet("albert", 3),
  leaflet("billa", 4),
  leaflet("penny", 5),
  leaflet("tesco", 6),
];

export const RECOVERY_BRANCHES: RecoveryBranch[] = [
  {
    id: "c0ffeeee-b001-4000-8000-000000000001",
    retailer_id: "lidl",
    external_id: "lidl-vyskov-brnenska-471-11",
    branch_name: "Lidl Vyškov",
    address_line: "Brněnská 471/11",
    city: "Vyškov",
    postal_code: "68201",
    latitude: 49.27417,
    longitude: 16.99199,
    is_active: true,
  },
  {
    id: "c0ffeeee-b002-4000-8000-000000000002",
    retailer_id: "kaufland",
    external_id: "kaufland-vyskov-5210",
    branch_name: "Kaufland Vyškov",
    address_line: "Cukrovarská 492/4",
    city: "Vyškov",
    postal_code: "68201",
    latitude: 49.2746053,
    longitude: 16.99461,
    is_active: true,
  },
  {
    id: "c0ffeeee-b003-4000-8000-000000000003",
    retailer_id: "albert",
    external_id: "albert-vyskov-u-jandovky",
    branch_name: "Albert Hypermarket Vyškov, U Jandovky",
    address_line: "U Jandovky 2",
    city: "Vyškov",
    postal_code: "68201",
    latitude: 49.2741636,
    longitude: 16.9894639,
    is_active: true,
  },
  {
    id: "c0ffeeee-b004-4000-8000-000000000004",
    retailer_id: "albert",
    external_id: "albert-vyskov-na-hranickach",
    branch_name: "Albert Supermarket Vyškov, Na Hraničkách",
    address_line: "Na Hraničkách 589/34",
    city: "Vyškov",
    postal_code: "68201",
    latitude: 49.2817,
    longitude: 16.9861,
    is_active: true,
  },
];

export const RECOVERY_OFFERS: RecoveryOffer[] = [
  offer("lidl", "Máslo 250 g", "maslo 250 g", "Pilos", "mléčné", "máslo", 39.9, 49.9, 250, "g", "kg", 0.25, 159.6, "butter.png", PUBLIC_IMAGE.dairy),
  offer("lidl", "Polotučné mléko 1 l", "polotucne mleko 1 l", "Pilos", "mléčné", "mléko", 17.9, 22.9, 1, "l", "l", 1, 17.9, "butter.png", PUBLIC_IMAGE.dairy),
  offer("lidl", "Eidam 45% 100 g", "eidam 45 100 g", "Pilos", "mléčné", "sýr", 22.9, 27.9, 100, "g", "kg", 0.1, 229, "cheese.png", PUBLIC_IMAGE.cheese),
  offer("lidl", "Chléb konzumní 500 g", "chleb konzumni 500 g", "Cea", "pečivo", "chléb", 24.9, 29.9, 500, "g", "kg", 0.5, 49.8, "butter.png", PUBLIC_IMAGE.other),
  offer("kaufland", "Kuřecí prsa 1 kg", "kureci prsa 1 kg", "K-Classic", "maso", "kuřecí", 119.9, 149.9, 1, "kg", "kg", 1, 119.9, "butter.png", PUBLIC_IMAGE.other),
  offer("kaufland", "Jablka Golden 1 kg", "jablka golden 1 kg", "K-Classic", "ovoce", "jablka", 29.9, 39.9, 1, "kg", "kg", 1, 29.9, "butter.png", PUBLIC_IMAGE.other),
  offer("kaufland", "Brambory konzumní 2 kg", "brambory konzumni 2 kg", "K-Classic", "zelenina", "brambory", 34.9, 44.9, 2, "kg", "kg", 2, 17.45, "butter.png", PUBLIC_IMAGE.other),
  offer("kaufland", "Cola 2 l", "cola 2 l", "K-Classic", "nápoje", "cola", 29.9, 36.9, 2, "l", "l", 2, 14.95, "butter.png", PUBLIC_IMAGE.other),
  offer("albert", "Jogurt bílý 150 g", "jogurt bily 150 g", "Albert Quality", "mléčné", "jogurt", 9.9, 14.9, 150, "g", "kg", 0.15, 66, "butter.png", PUBLIC_IMAGE.dairy),
  offer("albert", "Banány 1 kg", "banany 1 kg", "Albert", "ovoce", "banány", 27.9, 34.9, 1, "kg", "kg", 1, 27.9, "butter.png", PUBLIC_IMAGE.other),
  offer("albert", "Vejce M 10 ks", "vejce m 10 ks", "Albert Quality", "mléčné", "vejce", 44.9, 54.9, 10, "ks", "ks", 10, 4.49, "butter.png", PUBLIC_IMAGE.other),
  offer("albert", "Rýže dlouhozrnná 1 kg", "ryze dlouhozrnna 1 kg", "Albert Quality", "trvanlivé", "rýže", 32.9, 39.9, 1, "kg", "kg", 1, 32.9, "butter.png", PUBLIC_IMAGE.other),
  offer("billa", "Eidam plátky 100 g", "eidam platky 100 g", "Clever", "mléčné", "sýr", 24.9, 29.9, 100, "g", "kg", 0.1, 249, "cheese.png", PUBLIC_IMAGE.cheese),
  offer("billa", "Máslo 250 g", "maslo 250 g", "Clever", "mléčné", "máslo", 42.9, 52.9, 250, "g", "kg", 0.25, 171.6, "butter.png", PUBLIC_IMAGE.dairy),
  offer("billa", "Minerální voda 1,5 l", "mineralni voda 1 5 l", "Clever", "nápoje", "voda", 9.9, 12.9, 1.5, "l", "l", 1.5, 6.6, "butter.png", PUBLIC_IMAGE.other),
  offer("billa", "Rajčata 500 g", "rajcata 500 g", "BILLA", "zelenina", "rajčata", 29.9, 39.9, 500, "g", "kg", 0.5, 59.8, "butter.png", PUBLIC_IMAGE.other),
  offer("penny", "Mléko trvanlivé 1 l", "mleko trvanlive 1 l", "Karlova Koruna", "mléčné", "mléko", 16.9, 21.9, 1, "l", "l", 1, 16.9, "butter.png", PUBLIC_IMAGE.dairy),
  offer("penny", "Kuřecí stehna 1 kg", "kureci stehna 1 kg", "Penny", "maso", "kuřecí", 79.9, 99.9, 1, "kg", "kg", 1, 79.9, "butter.png", PUBLIC_IMAGE.other),
  offer("penny", "Těstoviny penne 500 g", "testoviny penne 500 g", "Karlova Koruna", "trvanlivé", "těstoviny", 19.9, 24.9, 500, "g", "kg", 0.5, 39.8, "butter.png", PUBLIC_IMAGE.other),
  offer("penny", "Pomeranče 1 kg", "pomerance 1 kg", "Penny", "ovoce", "pomeranče", 32.9, 39.9, 1, "kg", "kg", 1, 32.9, "butter.png", PUBLIC_IMAGE.other),
  offer("tesco", "Máslo 250 g", "maslo 250 g", "Tesco", "mléčné", "máslo", 41.9, 51.9, 250, "g", "kg", 0.25, 167.6, "butter.png", PUBLIC_IMAGE.dairy),
  offer("tesco", "Eidam 100 g", "eidam 100 g", "Tesco", "mléčné", "sýr", 23.9, 28.9, 100, "g", "kg", 0.1, 239, "cheese.png", PUBLIC_IMAGE.cheese),
  offer("tesco", "Cola 2 l", "cola 2 l", "Tesco", "nápoje", "cola", 31.9, 38.9, 2, "l", "l", 2, 15.95, "butter.png", PUBLIC_IMAGE.other),
  offer("tesco", "Chléb tmavý 500 g", "chleb tmavy 500 g", "Tesco", "pečivo", "chléb", 27.9, 32.9, 500, "g", "kg", 0.5, 55.8, "butter.png", PUBLIC_IMAGE.other),
];

function leaflet(retailerId: string, n: number): RecoveryLeaflet {
  const id = `c0ffeeee-000${n}-4000-8000-00000000000${n}`;
  return {
    id,
    retailer_id: retailerId,
    storage_bucket: "leaflet-intake",
    storage_path: `recovery/${retailerId}-${RECOVERY_VALID_FROM}.pdf`,
    filename: `${retailerId}-akcni-letak.pdf`,
    internal_leaflet_key: `recovery-${retailerId}-${RECOVERY_VALID_FROM}`,
    valid_from: RECOVERY_VALID_FROM,
    valid_to: RECOVERY_VALID_TO,
    page_count: 8,
    processing_status: "completed",
  };
}

function offer(
  storeId: string,
  extractedName: string,
  normalizedName: string,
  brand: string,
  category: string,
  subcategory: string,
  priceTotal: number,
  priceStandard: number,
  packQty: number,
  packUnit: string,
  unitBase: string,
  unitBaseQty: number,
  unitPriceValue: number,
  imageKey: string,
  imageUrl: string,
): RecoveryOffer {
  const leafletId = RECOVERY_LEAFLETS.find((row) => row.retailer_id === storeId)?.id;
  if (!leafletId) {
    throw new Error(`Missing recovery leaflet for ${storeId}`);
  }
  const family = `${storeId}:${normalizedName}`;
  return {
    store_id: storeId,
    leaflet_id: leafletId,
    source_type: "leaflet",
    extracted_name: extractedName,
    normalized_name: normalizedName,
    brand,
    category,
    subcategory,
    price_total: priceTotal,
    price_standard: priceStandard,
    currency: "CZK",
    pack_qty: packQty,
    pack_unit: packUnit,
    unit_base: unitBase,
    unit_base_qty: unitBaseQty,
    unit_price_value: unitPriceValue,
    unit_price_unit: unitBase,
    promo_type: priceStandard > priceTotal ? "sleva" : null,
    product_family_key: family,
    comparable_group_key: `${category}:${normalizedName}`,
    image_key: imageKey,
    image_url: imageUrl,
    review_status: "approved",
    valid_from: RECOVERY_VALID_FROM,
    valid_to: RECOVERY_VALID_TO,
    pipeline_note: RECOVERY_PIPELINE_NOTE,
  };
}
