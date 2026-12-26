import { describe, expect, it, vi } from "vitest";
import { publicLeafletAccess } from "./publicLeafletAccess";
const mock = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/lib/loadActiveLeaflets", () => ({ loadCatalogLeaflets: mock.load }));
describe("public leaflet delivery", () => {
  it("allows only a listed current or upcoming edition", async () => {
    mock.load.mockResolvedValue({ leaflets: [{ id: "published" }], unavailable: false });
    expect(await publicLeafletAccess("published")).toBeNull();
    expect((await publicLeafletAccess("unlisted"))?.status).toBe(404);
  });
  it("fails closed when the publication catalog is unavailable", async () => {
    mock.load.mockResolvedValue({ leaflets: [], unavailable: true });
    expect((await publicLeafletAccess("unlisted"))?.status).toBe(503);
  });
});
