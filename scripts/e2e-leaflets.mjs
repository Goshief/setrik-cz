const base = (process.env.LEAFLET_E2E_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

function assert(condition, message) {
  if (!condition) throw new Error(`E2E_LETAKY_FAILED: ${message}`);
}

async function get(path, init) {
  const response = await fetch(`${base}${path}`, { redirect: "manual", ...init });
  return response;
}

const catalogPage = await get("/letaky");
assert(catalogPage.ok, `/letaky HTTP ${catalogPage.status}`);
const catalogHtml = await catalogPage.text();
assert(catalogHtml.includes("Akční letáky"), "catalog heading missing");
assert(!catalogHtml.includes('href="/obchody/lidl"'), "catalog leaked store fallback card");

const api = await get("/api/letaky?limit=8");
assert(api.status === 200 || api.status === 503, `/api/letaky unexpected HTTP ${api.status}`);
const payload = await api.json();
assert(Array.isArray(payload.leaflets), "API leaflets must be an array");

if (payload.leaflets.length === 0) {
  console.log("E2E_LETAKY_NO_CURRENT_DATA: UI/API contract is reachable, but there is no current leaflet to finish viewer checks.");
  process.exitCode = 2;
} else {
  const leaflet = payload.leaflets[0];
  assert(/^\/letaky\/[0-9a-f-]+$/i.test(leaflet.href), "leaflet href is not a detail route");
  assert(!("storagePath" in leaflet) && !("storage_path" in leaflet), "public DTO leaked storage path");

  const detail = await get(leaflet.href);
  assert(detail.ok, `detail HTTP ${detail.status}`);
  const detailHtml = await detail.text();
  assert(detailHtml.includes("Prohlížení letáku"), "viewer heading missing");
  assert(detailHtml.includes("data-leaflet-viewer-shell"), "viewer shell missing");

  const file = await get(`/api/letaky/${encodeURIComponent(leaflet.id)}/file`, {
    headers: { Range: "bytes=0-15" },
  });
  assert(file.status === 200 || file.status === 206, `file proxy HTTP ${file.status}`);
  assert((file.headers.get("content-type") || "").includes("pdf"), "file proxy is not PDF");
  assert((file.headers.get("cache-control") || "").includes("no-store"), "file proxy must be private/no-store");

  console.log(`E2E_LETAKY_OK: ${leaflet.retailerName} ${leaflet.id}`);
}
