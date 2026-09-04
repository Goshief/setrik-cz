import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveLeafletDocument } from "./activeLeaflet";
import {
  LEAFLET_SIGNED_URL_TTL_SECONDS,
  contentTypeForLeaflet,
  coverCandidatePaths,
  resolveLeafletFileUrl,
} from "./leafletDocumentAccess";

const { createSignedUrl } = vi.hoisted(() => ({
  createSignedUrl: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: (path: string, expiresIn: number) =>
          createSignedUrl(bucket, path, expiresIn),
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
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("odvodí content-type z názvu souboru", () => {
    expect(contentTypeForLeaflet("pdf", "letak.pdf", null)).toBe("application/pdf");
    expect(contentTypeForLeaflet("image", "cover.webp", null)).toBe("image/webp");
  });

  it("navrhne možné cover cesty vedle PDF, ale nepředstírá produktový obrázek", () => {
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/cover.webp");
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/2026-w36.webp");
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
});
