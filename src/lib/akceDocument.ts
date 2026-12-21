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
