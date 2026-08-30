import { describe, expect, it } from "vitest";
import { buildHomeLeafletPreviews } from "./homeLeaflets";

describe("buildHomeLeafletPreviews", () => {
  it("builds a current leaflet from import metadata and offer validity", () => {
    const previews = buildHomeLeafletPreviews(
      [
        {
          id: "imp-1",
          created_at: "2026-08-28T08:00:00Z",
          meta: {
            store: "lidl",
            cover_url: "https://cdn.example.cz/lidl-cover.webp",
            source_url: "https://example.cz/lidl-letak.pdf",
            title: "Lidl od čtvrtka",
          },
        },
      ],
      [
        {
          import_id: "imp-1",
          store_id: "lidl",
          valid_from: "2026-08-27",
          valid_to: "2026-08-30",
        },
      ],
      "2026-08-29",
    );

    expect(previews).toEqual([
      expect.objectContaining({
        id: "imp-1",
        storeId: "lidl",
        storeName: "Lidl",
        title: "Lidl od čtvrtka",
        validFrom: "2026-08-27",
        validTo: "2026-08-30",
        coverUrl: "https://cdn.example.cz/lidl-cover.webp",
        href: "https://example.cz/lidl-letak.pdf",
      }),
    ]);
  });

  it("accepts alternate-schema metadata serialized in note", () => {
    const previews = buildHomeLeafletPreviews(
      [
        {
          id: 42,
          created_at: "2026-08-28T08:00:00Z",
          source_url: "https://example.cz/albert-letak.pdf",
          note: 'source:parser\nmeta:{"store_id":"albert","leaflet_cover_url":"https://cdn.example.cz/albert.jpg"}',
        },
      ],
      [
        {
          import_id: 42,
          store_id: "albert",
          valid_from: "2026-08-26",
          valid_to: "2026-09-01",
        },
      ],
      "2026-08-29",
    );

    expect(previews[0]).toMatchObject({
      storeName: "Albert",
      coverUrl: "https://cdn.example.cz/albert.jpg",
      href: "https://example.cz/albert-letak.pdf",
    });
  });

  it("does not present an ordinary product/source page as a leaflet cover", () => {
    const previews = buildHomeLeafletPreviews(
      [
        {
          id: "imp-2",
          meta: {
            store: "billa",
            source_url: "https://example.cz/letak",
          },
        },
      ],
      [
        {
          import_id: "imp-2",
          store_id: "billa",
          valid_from: "2026-08-27",
          valid_to: "2026-08-30",
        },
      ],
      "2026-08-29",
    );

    expect(previews).toEqual([]);
  });

  it("filters expired leaflet previews", () => {
    const previews = buildHomeLeafletPreviews(
      [
        {
          id: "imp-old",
          meta: {
            store: "kaufland",
            cover_url: "https://cdn.example.cz/old.webp",
          },
        },
      ],
      [
        {
          import_id: "imp-old",
          store_id: "kaufland",
          valid_from: "2026-08-01",
          valid_to: "2026-08-07",
        },
      ],
      "2026-08-29",
    );

    expect(previews).toEqual([]);
  });
});
