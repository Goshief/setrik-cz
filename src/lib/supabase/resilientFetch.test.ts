import { describe, expect, it, vi, afterEach } from "vitest";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";

describe("createResilientFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("isolates a failed catalog read from admin authorization, CMS and storage", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockImplementation(async () => new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const read = createResilientFetch(1_000);
    const base = "https://example.supabase.co";
    await read(base + "/rest/v1/offers_visible?limit=200");
    expect((await read(base + "/rest/v1/offers_visible?limit=1")).status).toBe(503);
    for (const path of ["/rest/v1/admin_users", "/rest/v1/content_entries", "/storage/v1/object/list/product-types"]) {
      expect((await read(base + path)).status).toBe(200);
    }
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("retries a failed resource after cooldown, while writes are never short circuited", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockImplementation(async () => new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const read = createResilientFetch(1_000);
    const url = "https://example.supabase.co/rest/v1/content_entries";
    await read(url);
    expect((await read(url)).status).toBe(503);
    expect((await read(url, { method: "POST" })).status).toBe(200);
    await vi.advanceTimersByTimeAsync(60_001);
    expect((await read(url)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not open a circuit when the caller cancels a read", async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new DOMException("cancelled", "AbortError"))
      .mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const read = createResilientFetch(1_000);
    const controller = new AbortController();
    controller.abort();
    const url = "https://example.supabase.co/rest/v1/content_entries";
    await expect(read(url, { signal: controller.signal })).rejects.toThrow();
    expect((await read(url)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("forwards reads to the recovered active project", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await createResilientFetch(1_000)(
      "https://qeemacnpokbklmmyidet.supabase.co/rest/v1/offers_visible",
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(response.status).toBe(200);
  });
});
