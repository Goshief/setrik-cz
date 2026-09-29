import { describe, expect, it, vi, afterEach } from "vitest";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";

describe("createResilientFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("bounds repeated unauthorized server reads without blocking other paths", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const guarded = createResilientFetch(1_000, { circuitUnauthorizedReads: true });
    const failed = "https://qeemacnpokbklmmyidet.supabase.co/rest/v1/offers_visible";
    expect((await guarded(failed)).status).toBe(401);
    const suppressed = await guarded(`${failed}?limit=20`);
    expect(suppressed.status).toBe(401);
    expect(await suppressed.json()).toMatchObject({ code: "SUPABASE_AUTH_CIRCUIT_OPEN" });
    expect((await guarded("https://qeemacnpokbklmmyidet.supabase.co/rest/v1/content_entries")).status).toBe(200);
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
