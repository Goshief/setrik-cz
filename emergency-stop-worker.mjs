/**
 * Zero-backend maintenance worker. It must not fetch Supabase, origin
 * assets, or any other application API. Deployed over setrik-cz so
 * production traffic cannot drain the paused project's EBS IO.
 */
const MAINTENANCE_HTML = `<!doctype html>
<html lang="cs">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Šetřík – údržba</title>
  </head>
  <body>
    <main>
      <h1>Probíhá údržba</h1>
      <p>Služba je dočasně nedostupná. Databázový provoz je zastavený.</p>
    </main>
  </body>
</html>`;

const UNREGISTER_SW = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: "window" });
    for (const client of clients) {
      if ("navigate" in client) client.navigate(client.url);
    }
  })());
});
`;

function maintenanceHeaders(contentType) {
  return {
    "content-type": contentType,
    "cache-control": "no-store, max-age=0",
    "retry-after": "3600",
  };
}

const worker = {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/sw.js") {
      return new Response(UNREGISTER_SW, {
        status: 200,
        headers: maintenanceHeaders("application/javascript; charset=utf-8"),
      });
    }

    const wantsJson = (request.headers.get("accept") || "").includes("application/json")
      || url.pathname.startsWith("/api/");
    if (wantsJson) {
      return new Response(
        JSON.stringify({
          ok: false,
          service: "setrik",
          supabase: "stopped",
          message: "Production traffic is stopped while the Supabase project recovers.",
        }),
        {
          status: 503,
          headers: maintenanceHeaders("application/json; charset=utf-8"),
        },
      );
    }

    return new Response(MAINTENANCE_HTML, {
      status: 503,
      headers: maintenanceHeaders("text/html; charset=utf-8"),
    });
  },
};

export default worker;
