import { describe, expect, it, vi, afterEach } from "vitest";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";

describe("createResilientFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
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
