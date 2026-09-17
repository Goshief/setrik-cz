import { describe, expect, it } from "vitest";
import {
  isProductionTrafficStopped,
  isStoppedSupabaseUrl,
} from "@/lib/productionTrafficStop";

describe("production traffic stop", () => {
  it("treats the exhausted original project as stopped", () => {
    expect(
      isStoppedSupabaseUrl("https://qeemacnpokbklmmyidet.supabase.co"),
    ).toBe(true);
    expect(
      isStoppedSupabaseUrl(
        "https://qeemacnpokbklmmyidet.supabase.co/rest/v1/offers_visible",
      ),
    ).toBe(true);
    expect(
      isStoppedSupabaseUrl("https://hghbllmoecgjltzyfljk.supabase.co"),
    ).toBe(false);
  });

  it("reads the operational stop flag", () => {
    expect(isProductionTrafficStopped({})).toBe(false);
    expect(
      isProductionTrafficStopped({ SETRIK_PRODUCTION_TRAFFIC_STOPPED: "true" }),
    ).toBe(true);
    expect(
      isProductionTrafficStopped({ SETRIK_PRODUCTION_TRAFFIC_STOPPED: "1" }),
    ).toBe(true);
  });
});
