export function canEmbedCatalog(request: Request, response: Response) {
  const url = new URL(request.url);
  return request.method === "GET" && url.pathname === "/akce" && !url.search &&
    !request.headers.has("rsc") && response.status === 200 &&
    response.headers.get("X-Akce-Verified-Document") === "1" &&
    response.headers.get("content-type")?.toLowerCase().startsWith("text/html") === true;
}

export function catalogScript(json: string) {
  return '<script type="application/json" id="akce-prepared">' +
    json.replace(/</g, "\\u003c") + "</script>";
}

export function appendPreparedCatalog(markup: Promise<string | null>) {
  return async (tag: { before(value: string, options: { html: boolean }): unknown }) => {
    const html = await markup.catch(() => null);
    if (html) tag.before(html, { html: true });
  };
}
