import { describe, expect, it, vi, afterEach } from "vitest";
import {
  buildPrimaryProductImageEndpoint,
  fetchPrimaryProductImageForOffer,
} from "@/lib/productImages";

describe("productImages", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  });

  it("builds the public RPC endpoint for one offer", () => {
    const url = buildPrimaryProductImageEndpoint("https://example.supabase.co", "42");
    expect(url.pathname).toBe("/rest/v1/rpc/get_primary_product_image_for_offer");
    expect(url.searchParams.get("p_offer_id")).toBe("42");
  });

  it("loads a representative image and preserves its role", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY = "publishable";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{
        image_url: "https://example.com/product.png",
        alt_text: "Máslo",
        image_role: "representative",
      }],
    }));

    await expect(fetchPrimaryProductImageForOffer("42")).resolves.toEqual({
      imageUrl: "https://example.com/product.png",
      altText: "Máslo",
      imageRole: "representative",
    });
  });

  it("does not expose malformed or missing image URLs", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY = "publishable";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ image_url: "javascript:alert(1)" }],
    }));

    await expect(fetchPrimaryProductImageForOffer("42")).resolves.toBeNull();
  });
});
