import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  resilient: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.create }));
vi.mock("@/lib/supabase/resilientFetch", () => ({
  createResilientFetch: mocks.resilient,
}));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-server-secret");
  vi.stubEnv("SUPABASE_ADMIN_FETCH_TIMEOUT_MS", "");
  vi.stubEnv("SUPABASE_SHED_RECOVERY_READS", "");
  mocks.create.mockReset().mockImplementation((_url, _key, options) => options);
  mocks.fetch.mockReset().mockResolvedValue(new Response("[]", { status: 200 }));
  mocks.resilient.mockReset().mockReturnValue(mocks.fetch);
});
afterEach(() => vi.unstubAllEnvs());

async function clientFetch() {
  const { getSupabaseAdmin } = await import("./supabaseAdmin");
  getSupabaseAdmin();
  return mocks.create.mock.calls[0][2].global.fetch as typeof fetch;
}

describe("admin client availability", () => {
  it.each(["", " ", "garbage", "0", "-1"])("uses the real six second default for invalid timeout %s", async (value) => {
    vi.stubEnv("SUPABASE_ADMIN_FETCH_TIMEOUT_MS", value);
    await clientFetch();
    expect(mocks.resilient).toHaveBeenCalledWith(6_000);
  });

  it("honors a configured timeout within the bounds", async () => {
    vi.stubEnv("SUPABASE_ADMIN_FETCH_TIMEOUT_MS", "12000");
    await clientFetch();
    expect(mocks.resilient).toHaveBeenCalledWith(12_000);
  });

  it("actually reads essential CMS and leaflet data by default", async () => {
    const read = await clientFetch();
    for (const table of ["content_entries", "leaflet_documents"]) {
      await read("https://example.supabase.co/rest/v1/" + table);
    }
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it("reports explicit recovery shedding as a failure rather than a successful empty catalog", async () => {
    vi.stubEnv("SUPABASE_SHED_RECOVERY_READS", "1");
    const read = await clientFetch();
    const response = await read("https://example.supabase.co/rest/v1/content_entries");
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("SUPABASE_RECOVERY_READ_SHED");
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
