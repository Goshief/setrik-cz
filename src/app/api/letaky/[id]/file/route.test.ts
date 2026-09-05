import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveLeaflet, ActiveLeafletDocument } from "@/lib/activeLeaflet";
import { readFileSync } from "node:fs";

const loadActiveLeafletById = vi.fn();
const resolveLeafletFileUrl = vi.fn();

vi.mock("@/lib/loadActiveLeaflets", () => ({
  loadActiveLeafletById: (...args: unknown[]) => loadActiveLeafletById(...args),
}));

vi.mock("@/lib/leafletDocumentAccess", () => ({
  resolveLeafletFileUrl: (...args: unknown[]) => resolveLeafletFileUrl(...args),
}));

const LEAFLET_ID = "11111111-1111-4111-8111-111111111111";
const SIGNED_URL =
  "https://qeemacnpokbklmmyidet.supabase.co/storage/v1/object/sign/leaflets/lidl/2026-w36.pdf?token=short-lived";

const document: ActiveLeafletDocument = {
  id: LEAFLET_ID,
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
};

const leaflet: ActiveLeaflet = {
  id: LEAFLET_ID,
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  validLabel: "01.09.2026–07.09.2026",
  href: `/letaky/${LEAFLET_ID}`,
  coverHref: null,
  sourceUrl: "https://www.lidl.cz/letak.pdf",
  pageCount: 8,
  mimeKind: "pdf",
  hasStoredDocument: true,
};

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function getFile(id: string) {
  const { GET } = await import("./route");
  return GET(new Request(`https://setrik.cz/api/letaky/${id}/file`), context(id));
}

describe("GET /api/letaky/[id]/file", () => {
  beforeEach(() => {
    loadActiveLeafletById.mockReset();
    resolveLeafletFileUrl.mockReset();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("redirects to a short-lived signed URL for a stored document", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document,
      leaflet,
    });
    resolveLeafletFileUrl.mockResolvedValue({ kind: "ok", url: SIGNED_URL });

    const response = await getFile(LEAFLET_ID);

    expect(loadActiveLeafletById).toHaveBeenCalledWith(LEAFLET_ID);
    expect(resolveLeafletFileUrl).toHaveBeenCalledWith(document);
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(SIGNED_URL);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(JSON.stringify([...response.headers.entries()])).not.toContain(
      "SUPABASE_SERVICE",
    );
  });

  it("returns 404 when the leaflet document is missing", async () => {
    loadActiveLeafletById.mockResolvedValue({ kind: "not_found" });

    const response = await getFile(LEAFLET_ID);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "not_found" });
    expect(resolveLeafletFileUrl).not.toHaveBeenCalled();
  });

  it("returns 404 when storage path and a safe source document are missing", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document: {
        ...document,
        storageBucket: null,
        storagePath: null,
        sourceUrl: null,
      },
      leaflet: { ...leaflet, sourceUrl: null, hasStoredDocument: false },
    });
    resolveLeafletFileUrl.mockResolvedValue({ kind: "missing" });

    const response = await getFile(LEAFLET_ID);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "missing_document" });
  });

  it("returns 404 for an invalid UUID without loading the document", async () => {
    const response = await getFile("not-a-uuid");
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "not_found" });
    expect(loadActiveLeafletById).not.toHaveBeenCalled();
    expect(resolveLeafletFileUrl).not.toHaveBeenCalled();
  });

  it("returns 503 when the backend is unavailable", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "unavailable",
      error: "timeout SUPABASE_SERVICE_ROLE_KEY service role",
    });

    const response = await getFile(LEAFLET_ID);
    const body = await response.json();
    const serialized = JSON.stringify(body);

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: "unavailable" });
    expect(serialized).not.toContain("timeout");
    expect(serialized).not.toContain("SUPABASE_SERVICE");
    expect(serialized).not.toContain("service role");
  });

  it("returns 503 when signing is unavailable and there is no http(s) fallback", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document: { ...document, sourceUrl: null },
      leaflet: { ...leaflet, sourceUrl: null },
    });
    resolveLeafletFileUrl.mockResolvedValue({ kind: "unavailable" });

    const response = await getFile(LEAFLET_ID);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: "unavailable" });
  });

  it("returns 500 when signing fails unexpectedly without a safe fallback", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document: { ...document, sourceUrl: null },
      leaflet: { ...leaflet, sourceUrl: null },
    });
    resolveLeafletFileUrl.mockResolvedValue({ kind: "error" });

    const response = await getFile(LEAFLET_ID);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "unavailable" });
    expect(JSON.stringify(body)).not.toContain("SUPABASE_SERVICE");
  });

  it("never redirects to javascript: or a relative source", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document,
      leaflet,
    });
    resolveLeafletFileUrl.mockResolvedValue({
      kind: "ok",
      url: "javascript:alert(1)",
    });

    const blocked = await getFile(LEAFLET_ID);
    expect(blocked.status).toBe(500);
    expect(blocked.headers.get("Location")).toBeNull();

    resolveLeafletFileUrl.mockResolvedValue({
      kind: "ok",
      url: "/relative/letak.pdf",
    });
    const relative = await getFile(LEAFLET_ID);
    expect(relative.status).toBe(500);
    expect(relative.headers.get("Location")).toBeNull();
  });

  it("does not put the service-role key into the JSON body", async () => {
    loadActiveLeafletById.mockRejectedValue(
      new Error("signed url failed SUPABASE_SERVICE_ROLE_KEY"),
    );

    const response = await getFile(LEAFLET_ID);
    const body = await response.json();
    const serialized = JSON.stringify(body);
    const routeSource = readFileSync(new URL("./route.ts", import.meta.url), "utf8");

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "unavailable" });
    expect(serialized).not.toContain("SUPABASE_SERVICE");
    expect(serialized).not.toContain("service role");
    expect(routeSource).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
    expect(routeSource).not.toMatch(/json\([^)]*SUPABASE_SERVICE_ROLE/);
    expect(routeSource).not.toContain("getSupabaseServiceRoleKeyFromEnv");
  });
});
