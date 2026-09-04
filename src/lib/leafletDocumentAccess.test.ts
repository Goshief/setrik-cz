import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveLeafletDocument } from "./activeLeaflet";
import {
  LEAFLET_SIGNED_URL_TTL_SECONDS,
  contentTypeForLeaflet,
  coverCandidatePaths,
  matchCoverCandidate,
  preferredGeneratedCoverPath,
  resolveLeafletCoverUrl,
  resolveLeafletFileUrl,
} from "./leafletDocumentAccess";

const { createSignedUrl, listObjects } = vi.hoisted(() => ({
  createSignedUrl: vi.fn(),
  listObjects: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: (path: string, expiresIn: number) =>
          createSignedUrl(bucket, path, expiresIn),
        list: (prefix: string, options?: unknown) =>
          listObjects(bucket, prefix, options),
      }),
    },
  }),
}));

function leafletDocument(
  overrides: Partial<ActiveLeafletDocument> = {},
): ActiveLeafletDocument {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    retailerId: "lidl",
    retailerName: "Lidl",
    title: "Lidl: akční leták",
    validFrom: "2026-09-01",
    validTo: "2026-09-07",
    sourceUrl: "https://www.lidl.cz/letak.pdf",
    internalLeafletKey: "lidl-2026-w36",
    createdAt: "2026-09-01T08:00:00Z",
    storageBucket: "leaflets",
    storagePath: "lidl/2026-w36.pdf",
    pageCount: 8,
    filename: "lidl.pdf",
    processingStatus: "ready",
    mimeKind: "pdf",
    ...overrides,
  };
}

describe("leaflet document access", () => {
  beforeEach(() => {
    createSignedUrl.mockReset();
    listObjects.mockReset();
    listObjects.mockResolvedValue({ data: [], error: null });
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("odvodí content-type z názvu souboru", () => {
    expect(contentTypeForLeaflet("pdf", "letak.pdf", null)).toBe("application/pdf");
    expect(contentTypeForLeaflet("image", "cover.webp", null)).toBe("image/webp");
    expect(contentTypeForLeaflet("image", "cover.jpg", null)).toBe("image/jpeg");
    expect(contentTypeForLeaflet("image", null, "lidl/2026-w36.webp")).toBe(
      "image/webp",
    );
  });

  it("navrhne možné cover cesty vedle PDF, ale nepředstírá produktový obrázek", () => {
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/cover.webp");
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/2026-w36.webp");
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/page-1.webp");
    expect(preferredGeneratedCoverPath("lidl/2026-w36.pdf")).toBe(
      "lidl/2026-w36.webp",
    );
    expect(
      matchCoverCandidate("lidl/2026-w36.pdf", [
        "2026-w36.pdf",
        "2026-w36.webp",
      ]),
    ).toBe("lidl/2026-w36.webp");
    expect(
      matchCoverCandidate("lidl/2026-w36.pdf", ["2026-w36.pdf", "page-1.webp"]),
    ).toBe("lidl/page-1.webp");
    expect(matchCoverCandidate("lidl/2026-w36.pdf", ["2026-w36.pdf"])).toBeNull();
  });

  it("vytvoří krátkodobý signed URL přes service-role na serveru (TTL 120 s)", async () => {
    const signedUrl =
      "https://example.supabase.co/storage/v1/object/sign/leaflets/lidl/2026-w36.pdf?token=abc";
    createSignedUrl.mockResolvedValue({
      data: { signedUrl },
      error: null,
    });

    const result = await resolveLeafletFileUrl(leafletDocument());

    expect(result).toEqual({ kind: "ok", url: signedUrl });
    expect(createSignedUrl).toHaveBeenCalledWith(
      "leaflets",
      "lidl/2026-w36.pdf",
      LEAFLET_SIGNED_URL_TTL_SECONDS,
    );
    expect(LEAFLET_SIGNED_URL_TTL_SECONDS).toBe(120);
  });

  it("spadne na https source_url, když storage cesta chybí", async () => {
    const result = await resolveLeafletFileUrl(
      leafletDocument({ storageBucket: null, storagePath: null }),
    );

    expect(result).toEqual({
      kind: "ok",
      url: "https://www.lidl.cz/letak.pdf",
    });
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it("nikdy nepoužije javascript: ani relativní source_url jako fallback", async () => {
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: null },
      error: { message: "not found" },
    });

    await expect(
      resolveLeafletFileUrl(
        leafletDocument({
          storageBucket: null,
          storagePath: null,
          sourceUrl: "javascript:alert(1)",
        }),
      ),
    ).resolves.toEqual({ kind: "missing" });

    await expect(
      resolveLeafletFileUrl(
        leafletDocument({
          storageBucket: null,
          storagePath: null,
          sourceUrl: "/local/letak.pdf",
        }),
      ),
    ).resolves.toEqual({ kind: "missing" });

    await expect(
      resolveLeafletFileUrl(
        leafletDocument({ sourceUrl: "javascript:alert(1)" }),
      ),
    ).resolves.toEqual({ kind: "error" });
  });

  it("vrátí unavailable, když chybí service-role a není bezpečný fallback", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    const result = await resolveLeafletFileUrl(
      leafletDocument({ sourceUrl: null }),
    );

    expect(result).toEqual({ kind: "unavailable" });
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it("pro PDF podepíše existující sourozenecký cover, např. lidl/2026-w36.webp", async () => {
    const signedUrl =
      "https://example.supabase.co/storage/v1/object/sign/leaflets/lidl/2026-w36.webp?token=cover";
    listObjects.mockResolvedValue({
      data: [{ name: "2026-w36.pdf" }, { name: "2026-w36.webp" }],
      error: null,
    });
    createSignedUrl.mockResolvedValue({
      data: { signedUrl },
      error: null,
    });

    const result = await resolveLeafletCoverUrl(leafletDocument());

    expect(result).toBe(signedUrl);
    expect(listObjects).toHaveBeenCalledWith("leaflets", "lidl", { limit: 100 });
    expect(createSignedUrl).toHaveBeenCalledWith(
      "leaflets",
      "lidl/2026-w36.webp",
      LEAFLET_SIGNED_URL_TTL_SECONDS,
    );
  });

  it("pro PDF použije page-1.webp, když stem.webp chybí", async () => {
    const signedUrl =
      "https://example.supabase.co/storage/v1/object/sign/leaflets/lidl/page-1.webp?token=cover";
    listObjects.mockResolvedValue({
      data: [{ name: "2026-w36.pdf" }, { name: "page-1.webp" }],
      error: null,
    });
    createSignedUrl.mockResolvedValue({
      data: { signedUrl },
      error: null,
    });

    await expect(resolveLeafletCoverUrl(leafletDocument())).resolves.toBe(
      signedUrl,
    );
    expect(createSignedUrl).toHaveBeenCalledWith(
      "leaflets",
      "lidl/page-1.webp",
      LEAFLET_SIGNED_URL_TTL_SECONDS,
    );
  });

  it("vrátí null, když u PDF cover kandidát neexistuje nebo podpis selže", async () => {
    listObjects.mockResolvedValue({
      data: [{ name: "2026-w36.pdf" }],
      error: null,
    });

    await expect(resolveLeafletCoverUrl(leafletDocument())).resolves.toBeNull();
    expect(createSignedUrl).not.toHaveBeenCalled();

    listObjects.mockResolvedValue({
      data: [{ name: "2026-w36.webp" }],
      error: null,
    });
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: null },
      error: { message: "not found" },
    });

    await expect(resolveLeafletCoverUrl(leafletDocument())).resolves.toBeNull();
  });

  it("pro uložený obrázek podepíše storage path bez listování složky", async () => {
    const signedUrl =
      "https://example.supabase.co/storage/v1/object/sign/leaflets/lidl/cover.webp?token=img";
    createSignedUrl.mockResolvedValue({
      data: { signedUrl },
      error: null,
    });

    const result = await resolveLeafletCoverUrl(
      leafletDocument({
        mimeKind: "image",
        storagePath: "lidl/cover.webp",
        filename: "cover.webp",
      }),
    );

    expect(result).toBe(signedUrl);
    expect(listObjects).not.toHaveBeenCalled();
    expect(createSignedUrl).toHaveBeenCalledWith(
      "leaflets",
      "lidl/cover.webp",
      LEAFLET_SIGNED_URL_TTL_SECONDS,
    );
  });
});
