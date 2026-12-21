import { expect, it } from "vitest";
import { canEmbedCatalog, catalogScript, appendPreparedCatalog } from "./akceDocument";
import { parsePreparedCatalog } from "./akceOffersLive";

it("requires a verified full HTML response even if the request supplies a marker", () => {
  const headers = { "X-Akce-Verified-Document": "1", "Content-Type": "text/html" };
  const path = "https://setrik.cz/akce";
  const request = new Request(path, { headers });
  const html = new Response("", { headers });
  expect(canEmbedCatalog(request, html)).toBe(true);
  expect(canEmbedCatalog(request, new Response("", { headers: { "Content-Type": "text/html" } }))).toBe(false);
  expect(canEmbedCatalog(request, new Response("", { headers, status: 401 }))).toBe(false);
  expect(canEmbedCatalog(new Request(path + "?page=2"), html)).toBe(false);
  expect(canEmbedCatalog(new Request(path, { headers: { rsc: "1" } }), html)).toBe(false);
});

it("round-trips markup as data and rejects expired or invalid pages", () => {
  const preparedAt = "2026-12-21T22:59:00Z";
  const now = Date.parse(preparedAt);
  const title = "</script><script>alert(1)</script>";
  const json = JSON.stringify({ preparedAt, result: { statusDateYmd: "2026-12-21", offers: [{title}] },
    productCardsByOfferId: {}, unavailable: false });
  const markup = catalogScript(json);
  expect(markup.match(/<\/script>/g)).toHaveLength(1);
  const text = markup.slice(markup.indexOf(">") + 1, -9);
  expect(parsePreparedCatalog(text, now)).toEqual(JSON.parse(json));
  expect(parsePreparedCatalog(text, now + 60_000)).toBeNull();
  expect(parsePreparedCatalog(text, now + 600_000)).toBeNull();
  expect(parsePreparedCatalog("bad", now)).toBeNull();
});

it("inserts only ready data at the end of the streamed head and tolerates a failed read", async () => {
  const values: string[] = [];
  const tag = { before: (value: string) => values.push(value) };
  await appendPreparedCatalog(Promise.reject(new Error("offline")))(tag);
  await appendPreparedCatalog(Promise.resolve(null))(tag);
  expect(values).toEqual([]);
  const data = catalogScript("{}");
  await appendPreparedCatalog(Promise.resolve(data))(tag);
  expect(values).toEqual([data]);
});
