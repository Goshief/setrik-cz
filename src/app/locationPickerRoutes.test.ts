import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as suggest } from "./api/location/suggest/route";
import { GET as nearbyStores } from "./api/location/nearby-stores/route";

const read = (relative: string) =>
  fs.readFileSync(path.join(process.cwd(), relative), "utf8");

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.MAPY_API_KEY;
});

describe("location route handlers", () => {
  it("rejects an unbounded nearby-store request", async () => {
    const response = await nearbyStores(
      new Request("http://localhost/api/location/nearby-stores"),
    );
    expect(response.status).toBe(400);
  });

  it("proxies Mapy.com suggestions without exposing the API key", async () => {
    process.env.MAPY_API_KEY = "server-test-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              name: "Praha",
              location: "Česko",
              position: { lat: 50.0755, lon: 14.4378 },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const response = await suggest(
      new Request("http://localhost/api/location/suggest?q=Praha"),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({
      suggestions: [
        expect.objectContaining({
          label: "Praha, Česko",
          latitude: 50.0755,
          longitude: 14.4378,
        }),
      ],
    });
    const upstream = new URL(String(fetchMock.mock.calls[0][0]));
    expect(upstream.hostname).toBe("api.mapy.com");
    expect(upstream.searchParams.get("apikey")).toBe("server-test-key");
    expect(JSON.stringify(body).includes("server-test-key")).toBe(false);
  });

  it("reports missing configuration, empty results and upstream Mapy errors", async () => {
    const missingKey = await suggest(
      new Request("http://localhost/api/location/suggest?q=Vyškov"),
    );
    expect(missingKey.status).toBe(503);
    await expect(missingKey.json()).resolves.toEqual({
      error: "Vyhledávání polohy není nakonfigurováno.",
    });

    process.env.MAPY_API_KEY = "server-test-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json({ items: [] }),
    );
    const empty = await suggest(
      new Request("http://localhost/api/location/suggest?q=Vyškov"),
    );
    expect(empty.status).toBe(200);
    await expect(empty.json()).resolves.toEqual({ suggestions: [] });

    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(null, { status: 429 }),
    );
    const upstreamError = await suggest(
      new Request("http://localhost/api/location/suggest?q=Vyškov"),
    );
    expect(upstreamError.status).toBe(502);
    await expect(upstreamError.json()).resolves.toEqual({
      error: "Vyhledávání polohy je dočasně nedostupné.",
    });
  });

  it("keeps the browser query bounded behind the nearby endpoint", () => {
    const picker = read("src/components/LocationPicker.tsx");
    const plan = read("src/app/plan-nakupu/PlanNakupuClient.tsx");
    const route = read("src/app/api/location/nearby-stores/route.ts");
    expect(picker).toContain("/api/location/nearby-stores");
    expect(plan).toContain("/api/location/nearby-stores");
    expect(picker).not.toContain('.from("store_branches")');
    expect(plan).not.toContain('.from("store_branches")');
    expect(route).toContain(".limit(NEARBY_BRANCH_QUERY_LIMIT)");
    expect(route).toContain(".gte(\"latitude\"");
  });

  it("provides modal, keyboard autocomplete and confirm interaction states", () => {
    const nav = read("src/components/AppNav.tsx");
    const picker = read("src/components/LocationPicker.tsx");
    expect(nav).toContain('aria-haspopup="dialog"');
    expect(picker).toContain('role={modal ? "dialog" : undefined}');
    expect(picker).toContain('event.key === "ArrowDown"');
    expect(picker).toContain('event.key === "Enter"');
    expect(picker).toContain('event.key === "Escape"');
    expect(picker).toContain("Potvrdit lokaci");
    expect(picker).toContain("writeLocationPreferences(draft)");
  });

  it("contracts empty/error states, radius refresh, map sync and responsive attribution", () => {
    const picker = read("src/components/LocationPicker.tsx");
    const map = read("src/components/LocationMap.tsx");
    const pickerCss = read("src/components/LocationPicker.module.css");
    const mapCss = read("src/components/LocationMap.module.css");

    expect(picker).toContain("Nenalezeny žádné odpovídající lokace.");
    expect(picker).toContain("V nastaveném okruhu nemáme žádné aktivní pobočky.");
    expect(picker).toContain("Obchody v okolí se nepodařilo načíst.");
    expect(picker).toContain(
      "[draft.latitude, draft.longitude, draft.radiusKm]",
    );
    expect(picker).toContain("selectedStoreId={selectedStoreId}");
    expect(picker).toContain("onSelectStore={selectStore}");
    expect(picker).toContain("aria-pressed={selected}");
    expect(map).toContain('marker.on("click", () => selectRef.current(id))');
    expect(map).toContain("© Seznam.cz a.s. a další");
    expect(map).toContain('href="https://mapy.com/"');
    expect(pickerCss).toContain("@media (max-width: 760px)");
    expect(pickerCss).toContain("flex-direction: column");
    expect(mapCss).toContain("@media (max-width: 760px)");
  });
});
