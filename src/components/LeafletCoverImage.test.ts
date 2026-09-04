import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  LeafletCoverImage,
  leafletCoverShowsFallback,
} from "./LeafletCoverImage";

describe("LeafletCoverImage", () => {
  it("ukáže cover route, dokud načtení neselže", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletCoverImage, {
        coverHref: "/api/letaky/11111111-1111-4111-8111-111111111111/cover",
        retailerName: "Lidl",
        imageClassName: "image",
        fallbackClassName: "fallback",
      }),
    );

    expect(html).toContain(
      'src="/api/letaky/11111111-1111-4111-8111-111111111111/cover"',
    );
    expect(html).not.toContain("fallback");
    expect(html).not.toContain("/obchody");
    expect(leafletCoverShowsFallback("/api/letaky/id/cover", false)).toBe(false);
  });

  it("fallback na název obchodu jen když cover chybí nebo API 404/selže, bez odkazu na /obchody", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletCoverImage, {
        coverHref: null,
        retailerName: "Lidl",
        imageClassName: "image",
        fallbackClassName: "fallback",
      }),
    );

    expect(html).toContain("fallback");
    expect(html).toContain("Lidl");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("/obchody");
    expect(leafletCoverShowsFallback(null, false)).toBe(true);
    expect(leafletCoverShowsFallback("/api/letaky/id/cover", true)).toBe(true);
  });
});
