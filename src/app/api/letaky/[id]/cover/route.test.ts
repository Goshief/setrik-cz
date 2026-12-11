import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mock = vi.hoisted(() => ({ assetFetch: vi.fn(), admin: vi.fn() }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { ASSETS: { fetch: mock.assetFetch } } }),
}));
vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdmin: mock.admin }));

describe("prepared leaflet covers", () => {
  it("streams the WebP from the Worker binding without querying Supabase", async () => {
    const id = "23306f6a-2e66-4c17-ada7-93df8bfc0bd5";
    mock.assetFetch.mockResolvedValue(new Response("prepared cover", {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public" },
    }));
    const result = await GET(new Request(`https://setrik.cz/api/letaky/${id}/cover`), {
      params: Promise.resolve({ id }),
    });
    expect(mock.assetFetch.mock.calls[0][0].pathname).toBe(`/leaflet-covers/${id}.webp`);
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toBe("image/webp");
    expect(result.headers.get("cache-control")).toContain("private");
    expect(await result.text()).toBe("prepared cover");
    expect(mock.admin).not.toHaveBeenCalled();
  });
});
