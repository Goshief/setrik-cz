import { describe, expect, it } from "vitest";
import { coverStoragePath, pdfStoragePath } from "./cover";
import { ingestDedupeKey, ingestRetailerLeaflets } from "./pipeline";
import { countPdfPages, fixturePdfBytes } from "./pdfMeta";
import { parseAlbertListing } from "./retailers/albert";
import { parseBillaDetail, parseBillaListing, billaAdapter } from "./retailers/billa";
import { parsePennyListing, parsePennyViewer, pennyAdapter } from "./retailers/penny";
import {
  kauflandAdapter,
  lidlAdapter,
  parseSchwarzOverviewHtml,
} from "./retailers/schwarzRetailers";
import { parseTescoListing } from "./retailers/tesco";
import { parseSchwarzOverviewJson } from "./schwarz";
import { createMemoryLookup, createMemoryWriter } from "./testing";
import type { HttpGet } from "./types";
import { parseCzechDateRange } from "./validity";

const LIDL_OVERVIEW = {
  categories: [
    {
      flyers: [
        {
          id: "01a0433c-f700-7af0-8d5a-566aac1389c6",
          name: "Akční leták OD ČTVRTKA",
          title: "3. 9. - 6. 9. 2026",
          pdfUrl:
            "https://assets.leaflets.schwarz/leaflets/pdfs/01a0433c-f700-7af0-8d5a-566aac1389c6.pdf",
          offerStartDate: "2026-09-03",
          offerEndDate: "2026-09-06",
          flyerUrlAbsolute:
            "https://www.lidl.cz/l/cs/letak/akcni-letak-od-ctvrtka-3-9-6-9-2026/ar/0",
        },
        {
          id: "01a0433e-4b05-7750-ba5d-0ef3109d15ed",
          name: "Spotřební zboží",
          title: "31. 8. - 6. 9. 2026",
          pdfUrl:
            "https://assets.leaflets.schwarz/leaflets/pdfs/01a0433e-4b05-7750-ba5d-0ef3109d15ed.pdf",
          offerStartDate: "2026-08-31",
          offerEndDate: "2026-09-06",
          flyerUrlAbsolute:
            "https://www.lidl.cz/l/cs/letak/spotrebni-zbozi-31-8-6-9-2026/ar/0",
        },
        {
          id: "01a0671f-0090-77ce-ab82-e81fa57ef174",
          name: "Akční leták OD PONDĚLÍ",
          title: "7. 9. - 9. 9. 2026",
          pdfUrl:
            "https://assets.leaflets.schwarz/leaflets/pdfs/01a0671f-0090-77ce-ab82-e81fa57ef174.pdf",
          offerStartDate: "2026-09-07",
          offerEndDate: "2026-09-13",
          flyerUrlAbsolute:
            "https://www.lidl.cz/l/cs/letak/akcni-letak-od-pondeli-7-9-9-9-2026/ar/0",
        },
      ],
    },
  ],
};

const KAUFLAND_OVERVIEW = {
  categories: [
    {
      flyers: [
        {
          id: "01a034cd-e16b-7f91-a33e-45a9c95fcade",
          name: "Kaufland",
          title: "02.09.2026 - 08.09.2026",
          pdfUrl:
            "https://assets.leaflets.schwarz/leaflets/pdfs/01a034cd-e16b-7f91-a33e-45a9c95fcade.pdf",
          offerStartDate: "2026-09-02",
          offerEndDate: "2026-09-08",
          flyerUrlAbsolute: "https://leaflets.kaufland.com/cz-CZ/weekly/ar/1000",
        },
        {
          id: "01a05845-23b4-7ebb-bf3f-d604eefdd3cf",
          name: "Kaufland",
          title: "02.09.2026 - 08.09.2026",
          pdfUrl:
            "https://assets.leaflets.schwarz/leaflets/pdfs/01a05845-23b4-7ebb-bf3f-d604eefdd3cf.pdf",
          offerStartDate: "2026-09-02",
          offerEndDate: "2026-09-08",
          flyerUrlAbsolute: "https://leaflets.kaufland.com/cz-CZ/hyper/ar/1000",
        },
        {
          id: "01a05845-89cc-7bd3-9395-c9c60d12d899",
          name: "Kaufland",
          title: "02.09.2026 - 29.09.2026",
          pdfUrl:
            "https://assets.leaflets.schwarz/leaflets/pdfs/01a05845-89cc-7bd3-9395-c9c60d12d899.pdf",
          offerStartDate: "2026-09-02",
          offerEndDate: "2026-09-29",
          flyerUrlAbsolute: "https://leaflets.kaufland.com/cz-CZ/catalog/ar/1000",
        },
      ],
    },
  ],
};

const LIDL_HTML = `<section class="leaflets-overview">
<a href="https://www.lidl.cz/l/cs/letak/akcni-letak-od-ctvrtka-3-9-6-9-2026/ar/0"
   class="flyer"
   id="flyer-01a0433c-f700-7af0-8d5a-566aac1389c6">
  <div class="flyer__name">Akční leták OD ČTVRTKA</div>
  <span class="flyer__title">3. 9. - 6. 9. 2026</span>
</a>
</section>`;

const ALBERT_HTML = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
  props: {
    pageProps: {
      leaflets: [
        {
          __typename: "Leaflet",
          id: 3332979,
          title: "Supermarket",
          downloadUrl: "https://view.publitas.com/albert/3332979/file.pdf",
          viewUrl: "https://www.albert.cz/letak/3332979",
          validityStartDateFormatted: "2026-09-02",
          validityEndDateFormatted: "2026-09-08",
          locationType: "supermarket",
        },
        {
          __typename: "Leaflet",
          id: 3332980,
          title: "Hypermarket",
          downloadUrl: "https://view.publitas.com/albert/3332980/file.pdf",
          viewUrl: "https://www.albert.cz/letak/3332980",
          validityStartDateFormatted: "2026-09-02",
          validityEndDateFormatted: "2026-09-08",
          locationType: "hypermarket",
        },
      ],
    },
  },
})}</script>`;

const BILLA_LISTING = `<a href="/letaky-billa?tab=letaky-billa/velky-letak">Velký leták</a>`;
const BILLA_DETAIL = `<a href="https://view.publitas.com/64069/2709538/pdfs/cc21bde0.pdf?response-content-disposition=attachment%3B+filename%2A%3DUTF-8%27%27BILLA.cz%2520-%2520Velk%25C3%25BD%2520let%25C3%25A1k%25202.%25209.%2520-%25208.%25209.%25202026.pdf">PDF</a>`;
const PENNY_LISTING = `<img alt="titulka letáku 2. 9. - 8. 9." src="https://example.invalid/36KW_ONE_02_09_2026_Leafter_WEB_page-0001.jpg" />
<a href="https://files.rewe.co.at/PennyIntLeaflet/CZ/02_09_2026_skola/">otevřít leták od 2. 9. - 8. 9.</a>`;
const PENNY_VIEWER = `<a href="./files/publication/letak.pdf">PDF</a>`;
const TESCO_HTML = `<a href="https://view.publitas.com/11111/22222/pdfs/abc.pdf?response-content-disposition=attachment%3B+filename%2A%3DUTF-8%27%27Tesco%2520letak%25203.%25209.%2520-%25209.%25209.%25202026.pdf">Stáhnout PDF</a>`;

function mockGet(
  routes: Record<
    string,
    {
      text?: string;
      bytes?: Uint8Array;
      status?: number;
      contentType?: string;
    }
  >,
): HttpGet {
  return async (url) => {
    const hit =
      routes[url] ??
      Object.entries(routes).find(([key]) => url.startsWith(key) || url.includes(key))?.[1];
    if (!hit) {
      return {
        ok: false,
        status: 404,
        url,
        contentType: null,
        text: async () => "",
        bytes: async () => new Uint8Array(),
      };
    }
    const status = hit.status ?? 200;
    const bytes = hit.bytes ?? new TextEncoder().encode(hit.text ?? "");
    return {
      ok: status >= 200 && status < 300,
      status,
      url,
      contentType: hit.contentType ?? "text/html",
      text: async () => hit.text ?? new TextDecoder().decode(bytes),
      bytes: async () => bytes,
    };
  };
}

describe("leaflet validity parser", () => {
  it("parses Czech ranges with a year on one side", () => {
    expect(parseCzechDateRange("3. 9. - 6. 9. 2026")).toMatchObject({
      from: "2026-09-03",
      to: "2026-09-06",
    });
    expect(parseCzechDateRange("31. 8. - 6. 9. 2026")).toMatchObject({
      from: "2026-08-31",
      to: "2026-09-06",
    });
    expect(parseCzechDateRange("02.09.2026 - 08.09.2026")).toMatchObject({
      from: "2026-09-02",
      to: "2026-09-08",
    });
  });

  it("does not invent a year when none is present", () => {
    const parsed = parseCzechDateRange("2. 9. - 8. 9.");
    expect(parsed.from).toBeNull();
    expect(parsed.to).toBeNull();
  });

  it("parses platný do without inventing valid_from", () => {
    expect(parseCzechDateRange("Platný do 8.9.2026")).toMatchObject({
      from: null,
      to: "2026-09-08",
    });
  });

  it("does not treat URL path segments as dates", () => {
    expect(
      parseCzechDateRange(
        "https://view.publitas.com/11111/22222/pdfs/abc.pdf Tesco letak 3. 9. - 9. 9. 2026.pdf",
      ),
    ).toMatchObject({ from: "2026-09-03", to: "2026-09-09" });
  });
});

describe("retailer discovery fixtures", () => {
  it("Lidl overview JSON extracts PDF URL, validity and flyer UUID key", () => {
    const items = parseSchwarzOverviewJson("lidl", LIDL_OVERVIEW);
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.internalLeafletKey)).toContain(
      "01a0433c-f700-7af0-8d5a-566aac1389c6",
    );
    const thursday = items.find((item) => item.title.includes("ČTVRTKA"));
    expect(thursday?.pdfUrl).toContain(".pdf");
    expect(thursday?.validFrom).toBe("2026-09-03");
    expect(thursday?.validTo).toBe("2026-09-06");
  });

  it("Lidl HTML fallback still extracts identifier and date range", () => {
    const items = parseSchwarzOverviewHtml(
      "lidl",
      LIDL_HTML,
      "https://www.lidl.cz/c/akcni-letak/s10008644",
    );
    expect(items[0]?.internalLeafletKey).toBe("01a0433c-f700-7af0-8d5a-566aac1389c6");
    expect(items[0]?.validFrom).toBe("2026-09-03");
    expect(items[0]?.validTo).toBe("2026-09-06");
    expect(items[0]?.pdfUrl).toBeNull();
  });

  it("Kaufland overview keeps all current variants with distinct keys", () => {
    const items = parseSchwarzOverviewJson("kaufland", KAUFLAND_OVERVIEW);
    expect(items).toHaveLength(3);
    expect(new Set(items.map((item) => item.internalLeafletKey)).size).toBe(3);
    expect(items.every((item) => item.pdfUrl?.endsWith(".pdf"))).toBe(true);
    expect(items.some((item) => item.validTo === "2026-09-29")).toBe(true);
  });

  it("Albert NEXT_DATA extracts supermarket and hypermarket PDFs", () => {
    const items = parseAlbertListing(ALBERT_HTML);
    expect(items).toHaveLength(2);
    expect(items.map((item) => item.internalLeafletKey).sort()).toEqual([
      "3332979",
      "3332980",
    ]);
    expect(items[0]?.pdfUrl).toContain("publitas.com");
    expect(items.every((item) => item.validFrom === "2026-09-02")).toBe(true);
    expect(items.every((item) => item.validTo === "2026-09-08")).toBe(true);
  });

  it("Billa listing finds detail tabs and detail page yields Publitas PDF", () => {
    const details = parseBillaListing(BILLA_LISTING);
    expect(details.some((url) => url.includes("velky-letak"))).toBe(true);
    const items = parseBillaDetail(
      BILLA_DETAIL,
      "https://www.billa.cz/letaky-billa?tab=letaky-billa/velky-letak",
    );
    expect(items).toHaveLength(1);
    expect(items[0]?.internalLeafletKey).toBe("2709538");
    expect(items[0]?.pdfUrl).toContain("publitas.com");
    expect(items[0]?.validFrom).toBe("2026-09-02");
    expect(items[0]?.validTo).toBe("2026-09-08");
  });

  it("Penny listing extracts REWE folder key and listing dates", () => {
    const items = parsePennyListing(PENNY_LISTING);
    expect(items).toHaveLength(1);
    expect(items[0]?.internalLeafletKey).toBe("02_09_2026_skola");
    expect(items[0]?.sourceUrl).toContain("files.rewe.co.at");
    expect(items[0]?.validFrom).toBe("2026-09-02");
    expect(items[0]?.validTo).toBe("2026-09-08");
    const pdf = parsePennyViewer(
      PENNY_VIEWER,
      "https://files.rewe.co.at/PennyIntLeaflet/CZ/02_09_2026_skola/",
    );
    expect(pdf).toContain("letak.pdf");
  });

  it("Tesco HTML extracts Publitas PDF and dates from filename", () => {
    const items = parseTescoListing(TESCO_HTML, "https://www.itesco.cz/");
    expect(items).toHaveLength(1);
    expect(items[0]?.pdfUrl).toContain("publitas.com");
    expect(items[0]?.validFrom).toBe("2026-09-03");
    expect(items[0]?.validTo).toBe("2026-09-09");
  });
});

describe("ingest pipeline", () => {
  const pdf = fixturePdfBytes(3);
  const lidlJson = JSON.stringify(LIDL_OVERVIEW);

  it("counts pages from PDF catalog without a native library", () => {
    expect(countPdfPages(pdf)).toBe(3);
    expect(countPdfPages(new Uint8Array([1, 2, 3]))).toBeNull();
  });

  it("Lidl dry-run downloads PDF metadata and does not write", async () => {
    const writer = createMemoryWriter();
    const result = await ingestRetailerLeaflets(lidlAdapter, {
      mode: "dry-run",
      writer,
      get: mockGet({
        "client_locale=lidl/cs-CZ": { text: lidlJson, contentType: "application/json" },
        "assets.leaflets.schwarz": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(result.items.filter((item) => item.action === "would-insert")).toHaveLength(3);
    expect(result.items[0]?.pageCount).toBe(3);
    expect(result.items[0]?.storagePath).toMatch(/^lidl\/.+\.pdf$/);
    expect(writer.documents).toHaveLength(0);
    expect(writer.files.size).toBe(0);
  });

  it("current-only ingest skips future Lidl weeks", async () => {
    const result = await ingestRetailerLeaflets(lidlAdapter, {
      mode: "dry-run",
      asOfYmd: "2026-09-04",
      get: mockGet({
        "client_locale=lidl/cs-CZ": { text: lidlJson, contentType: "application/json" },
        "assets.leaflets.schwarz": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(result.items.filter((item) => item.action === "would-insert")).toHaveLength(2);
    expect(result.items.some((item) => item.action === "skipped-not-current")).toBe(true);
  });

  it("apply uploads PDF + sibling cover and inserts leaflet_documents once", async () => {
    const writer = createMemoryWriter();
    const cover = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
    const first = await ingestRetailerLeaflets(lidlAdapter, {
      mode: "apply",
      writer,
      lookup: createMemoryLookup(),
      coverRenderer: async () => cover,
      asOfYmd: "2026-09-04",
      get: mockGet({
        "client_locale=lidl/cs-CZ": { text: lidlJson, contentType: "application/json" },
        "assets.leaflets.schwarz": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(first.items.filter((item) => item.action === "inserted")).toHaveLength(2);
    expect(writer.documents).toHaveLength(2);
    expect([...writer.files.keys()].some((path) => path.endsWith("-cover.webp"))).toBe(true);
    expect(writer.documents[0]).toMatchObject({
      retailer_id: "lidl",
      processing_status: "ready",
      storage_bucket: "leaflets",
    });
    expect(pdfStoragePath("lidl", first.items[0]!.internalLeafletKey)).toBe(
      writer.documents[0]?.storage_path,
    );
    expect(coverStoragePath(String(writer.documents[0]?.storage_path))).toMatch(/-cover\.webp$/);

    const second = await ingestRetailerLeaflets(lidlAdapter, {
      mode: "apply",
      writer,
      asOfYmd: "2026-09-04",
      lookup: createMemoryLookup(
        writer.documents.map((row) => ({
          id: String(row.id),
          retailer_id: String(row.retailer_id),
          internal_leaflet_key: String(row.internal_leaflet_key),
          valid_from: (row.valid_from as string | null) ?? null,
          valid_to: (row.valid_to as string | null) ?? null,
        })),
      ),
      get: mockGet({
        "client_locale=lidl/cs-CZ": { text: lidlJson, contentType: "application/json" },
      }),
    });
    expect(second.items.filter((item) => item.action === "skipped-duplicate")).toHaveLength(2);
    expect(writer.documents).toHaveLength(2);
  });

  it("Kaufland apply keeps three concurrent variants", async () => {
    const writer = createMemoryWriter();
    const result = await ingestRetailerLeaflets(kauflandAdapter, {
      mode: "apply",
      writer,
      lookup: createMemoryLookup(),
      get: mockGet({
        "client_locale=kaufland/cs-CZ": {
          text: JSON.stringify(KAUFLAND_OVERVIEW),
          contentType: "application/json",
        },
        "assets.leaflets.schwarz": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(result.needsLiveSelector).toMatch(/NEEDS_LIVE_SELECTOR/);
    expect(result.items).toHaveLength(3);
    expect(result.items.every((item) => item.action === "inserted")).toBe(true);
    expect(
      new Set(
        result.items.map((item) =>
          ingestDedupeKey({
            retailerId: item.retailerId,
            title: item.title,
            sourceUrl: item.sourceUrl,
            pdfUrl: item.pdfUrl,
            internalLeafletKey: item.internalLeafletKey,
            validFrom: item.validFrom,
            validTo: item.validTo,
            validityEvidence: [],
            filename: null,
          }),
        ),
      ).size,
    ).toBe(3);
  });

  it("Billa adapter follows listing → detail → PDF", async () => {
    const result = await ingestRetailerLeaflets(billaAdapter, {
      mode: "dry-run",
      get: mockGet({
        "https://www.billa.cz/akcni-letaky": { text: BILLA_LISTING },
        "velky-letak": { text: BILLA_DETAIL },
        "publitas.com": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(result.items.length).toBeGreaterThanOrEqual(1);
    expect(result.items[0]?.pdfUrl).toContain("publitas.com");
    expect(result.items[0]?.action).toBe("would-insert");
  });

  it("Penny adapter resolves flippingbook PDF and skips insert without apply", async () => {
    const result = await ingestRetailerLeaflets(pennyAdapter, {
      mode: "dry-run",
      get: mockGet({
        "https://www.penny.cz/nabidky/letaky": { text: PENNY_LISTING },
        "files.rewe.co.at/PennyIntLeaflet/CZ/02_09_2026_skola": { text: PENNY_VIEWER },
        "letak.pdf": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.pdfUrl).toContain("letak.pdf");
    expect(result.items[0]?.internalLeafletKey).toBe("02_09_2026_skola");
    expect(result.items[0]?.action).toBe("would-insert");
  });

  it("skips publishing when validity is incomplete rather than inventing dates", async () => {
    const writer = createMemoryWriter();
    const result = await ingestRetailerLeaflets(pennyAdapter, {
      mode: "apply",
      writer,
      lookup: createMemoryLookup(),
      get: mockGet({
        "https://www.penny.cz/nabidky/letaky": {
          text: `<a href="https://files.rewe.co.at/PennyIntLeaflet/CZ/no_dates_folder/">letak</a>`,
        },
        no_dates_folder: { text: `<a href="./files/publication/letak.pdf">PDF</a>` },
        "letak.pdf": { bytes: pdf, contentType: "application/pdf" },
      }),
    });
    expect(result.items[0]?.validFrom).toBeNull();
    expect(result.items[0]?.validTo).toBeNull();
    expect(result.items[0]?.publishable).toBe(false);
    expect(result.items[0]?.action).toBe("skipped-unpublished-validity");
    expect(writer.documents).toHaveLength(0);
  });
});
