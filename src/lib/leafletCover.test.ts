import { describe, expect, it, vi } from "vitest";
import { ensureLeafletCover, type LeafletCoverStoragePort } from "./leafletCover";

function memoryStorage(initial: Record<string, Uint8Array>): LeafletCoverStoragePort & {
  files: Record<string, Uint8Array>;
} {
  const files = { ...initial };
  return {
    files,
    async listNames(_bucket, prefix) {
      const folder = prefix ? `${prefix}/` : "";
      return Object.keys(files)
        .filter((path) => (folder ? path.startsWith(folder) : !path.includes("/")))
        .map((path) => path.slice(folder.length));
    },
    async download(_bucket, path) {
      return files[path] ?? null;
    },
    async upload(_bucket, path, body) {
      if (files[path]) return "exists";
      files[path] = body;
      return "ok";
    },
  };
}

describe("ensureLeafletCover", () => {
  it("použije existující sourozenecký cover a negeneruje znovu", async () => {
    const renderPage1 = vi.fn(async () => new Uint8Array([1, 2, 3]));
    const storage = memoryStorage({
      "lidl/2026-w36.pdf": new Uint8Array([37, 80, 68, 70]),
      "lidl/2026-w36.webp": new Uint8Array([9, 9, 9]),
    });

    const result = await ensureLeafletCover(
      { bucket: "leaflets", storagePath: "lidl/2026-w36.pdf" },
      { storage, renderPage1 },
    );

    expect(result).toEqual({
      coverPath: "lidl/2026-w36.webp",
      generated: false,
      reason: "existing",
    });
    expect(renderPage1).not.toHaveBeenCalled();
  });

  it("vygeneruje page-1 webp vedle PDF, když kandidát chybí", async () => {
    const coverBytes = new Uint8Array([82, 73, 70, 70]);
    const storage = memoryStorage({
      "lidl/2026-w36.pdf": new Uint8Array([37, 80, 68, 70]),
    });

    const result = await ensureLeafletCover(
      { bucket: "leaflets", storagePath: "lidl/2026-w36.pdf" },
      {
        storage,
        renderPage1: async () => coverBytes,
      },
    );

    expect(result).toEqual({
      coverPath: "lidl/2026-w36.webp",
      generated: true,
      reason: "generated",
    });
    expect(storage.files["lidl/2026-w36.webp"]).toEqual(coverBytes);
  });

  it("fallbackne jen když generování opravdu není k dispozici nebo selže", async () => {
    const empty = memoryStorage({
      "lidl/2026-w36.pdf": new Uint8Array([37, 80, 68, 70]),
    });

    await expect(
      ensureLeafletCover(
        { bucket: "leaflets", storagePath: "lidl/2026-w36.pdf" },
        { storage: empty, renderPage1: null },
      ),
    ).resolves.toEqual({
      coverPath: null,
      generated: false,
      reason: "unavailable",
    });

    await expect(
      ensureLeafletCover(
        { bucket: "leaflets", storagePath: "lidl/2026-w36.pdf" },
        {
          storage: empty,
          renderPage1: async () => null,
        },
      ),
    ).resolves.toEqual({
      coverPath: null,
      generated: false,
      reason: "failed",
    });
  });
});
