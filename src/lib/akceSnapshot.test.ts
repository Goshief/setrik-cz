import { afterEach, expect, it, vi } from "vitest";
import { AkcePages, prepareDefaultCatalog, readDefaultCatalog } from "./akceSnapshot";

const load = vi.hoisted(() => vi.fn());
vi.mock("./akceLeafletOnly", () => ({ loadDemoAkceOffersPage: load }));
vi.mock("./akceOffersPage", () => ({ buildAkceProductCards: () => ({}) }));
afterEach(() => { vi.useRealTimers(); load.mockReset(); });

function setup() {
  const values = new Map();
  const obj = new AkcePages({ storage: {
    get: async k => values.get(k),
    put: async (k, v) => { values.set(k, v); },
  } });
  return { AKCE_PAGES: { idFromName: String, get: () => ({
    fetch: (url: string, init?: RequestInit) => obj.fetch(new Request(url, init)),
  }) } };
}
const row = { id: "42", review_reason: "private", source_type: "leaflet" };
const full = { statusDateYmd: "2026-12-21", total: 1, offers: [row] };

it("serves the scheduled public page without another query and ignores partial replacements", async () => {
  vi.useFakeTimers().setSystemTime(new Date("2026-12-21T12:00:00Z"));
  const env = setup();
  expect(await readDefaultCatalog(env)).toBeNull();
  load.mockResolvedValueOnce(full).mockResolvedValueOnce({ ...full, partial: true, total: 2 });
  await prepareDefaultCatalog(env);
  vi.advanceTimersByTime(300000);
  await prepareDefaultCatalog(env);
  const response = await readDefaultCatalog(env);
  const payload = await response!.json();
  expect(payload.result.total).toBe(1);
  expect(payload.result.offers[0]).not.toHaveProperty("review_reason");
  expect(load).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(300000);
  expect(await readDefaultCatalog(env)).toBeNull();
});

it("respects the production stop and drops the previous Prague date at midnight", async () => {
  vi.useFakeTimers().setSystemTime(new Date("2026-12-21T22:59:30Z"));
  const env = setup();
  await prepareDefaultCatalog({ ...env, SETRIK_PRODUCTION_TRAFFIC_STOPPED: "true" });
  expect(load).not.toHaveBeenCalled();
  load.mockResolvedValue(full);
  await prepareDefaultCatalog(env);
  expect(await readDefaultCatalog(env)).not.toBeNull();
  vi.advanceTimersByTime(30000);
  expect(await readDefaultCatalog(env)).toBeNull();
});
