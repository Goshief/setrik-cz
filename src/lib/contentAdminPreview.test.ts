import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ read: vi.fn(), cached: vi.fn() }));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => (...args: unknown[]) => {
    mocks.cached();
    return fn(...args);
  },
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({ from: () => ({ select: () => ({ in: mocks.read }) }) }),
}));
vi.mock("@/lib/contentRegistry", () => ({
  CONTENT_DEFINITIONS: [{key:"home.test",defaultValue:"fallback"}],
  getContentDefinition: () => ({defaultValue:"fallback"}),
  getDefaultContentValue: () => "fallback",
}));
vi.mock("@/lib/cmsValidation", () => ({
  ContentConflictError: Error,
  ContentValidationError: Error,
  validateContentWrite: vi.fn(),
}));
import { resolveContentEntriesWithStatus } from "./content";

describe("admin CMS preview", () => {
  it("bypasses the cross-request public cache and shows the latest draft", async () => {
    mocks.cached.mockClear();
    mocks.read.mockResolvedValueOnce({
      data: [{content_key:"home.test",default_value:"fallback",approved_value:"public",draft_value:"draft one"}],
      error:null,
    }).mockResolvedValueOnce({
      data: [{content_key:"home.test",default_value:"fallback",approved_value:"public",draft_value:"draft two"}],
      error:null,
    });
    expect((await resolveContentEntriesWithStatus(["home.test"], {preview:true})).entries["home.test"].value).toBe("draft one");
    expect((await resolveContentEntriesWithStatus(["home.test"], {preview:true})).entries["home.test"].value).toBe("draft two");
    expect(mocks.cached).not.toHaveBeenCalled();
  });
  it("marks shed or failed CMS data unavailable", async () => {
    const log = vi.spyOn(console,"warn").mockImplementation(() => {});
    try {
      mocks.read.mockResolvedValue({data:null,error:{message:"CMS read temporarily unavailable during recovery"}});
      expect((await resolveContentEntriesWithStatus(["home.test"], {preview:true})).unavailable).toBe(true);
    } finally { log.mockRestore(); }
  });
});
