import { describe, expect, it, vi, afterEach } from "vitest";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";

describe("createResilientFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not send any request to the exhausted original project", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await createResilientFetch(1_000)(
      "https://qeemacnpokbklmmyidet.supabase.co/rest/v1/offers_visible",
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "SUPABASE_PROJECT_TRAFFIC_STOPPED",
    });
  });
});
