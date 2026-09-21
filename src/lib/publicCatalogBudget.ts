/**
 * Enforces shared, per-visitor budgets before server-only catalog reads.
 * Only cf-connecting-ip is trusted; query strings, caller supplied XFF,
 * User-Agent and arbitrary session IDs cannot reset counters.
 *
 * Cloudflare Rate Limiting bindings are per colo and eventually consistent.
 * This is an abuse throttle, not a guarantee against distributed scraping.
 */
export type PublicCatalogBudgetKind = "home" | "discovery";

type RateLimitBinding = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

export type PublicCatalogBudgetBindings = {
  PUBLIC_CATALOG_BUDGET?: RateLimitBinding;
  PUBLIC_DISCOVERY_BUDGET?: RateLimitBinding;
};

const RETRY_AFTER_SECONDS = 60;
const rateLimitedBody = {
  error: "Příliš mnoho požadavků. Zkuste to za chvíli.",
  unavailable: true,
  offers: [],
};

function rateLimitedResponse(): Response {
  return Response.json(rateLimitedBody, {
    status: 429,
    headers: {
      "Cache-Control": "no-store",
      "Retry-After": String(RETRY_AFTER_SECONDS),
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function budgetUnavailableResponse(): Response {
  return Response.json(
    { error: "Ochrana veřejného katalogu není dostupná.", unavailable: true, offers: [] },
    {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

/**
 * Shared budget across all four offer APIs: 45/min/client.
 * Discovery endpoints (leaflets, suggestions, assistant) share a second,
 * stricter 18/min/client budget. Filter/page changes consume the same key.
 * A missing production binding or untrusted/missing client identity fails closed.
 */
export async function checkPublicCatalogBudget(
  request: Request,
  kind: PublicCatalogBudgetKind,
  bindings: PublicCatalogBudgetBindings,
): Promise<Response | null> {
  const ip = request.headers.get("cf-connecting-ip")?.trim();
  if (!ip || !bindings.PUBLIC_CATALOG_BUDGET ||
      (kind === "discovery" && !bindings.PUBLIC_DISCOVERY_BUDGET)) {
    return budgetUnavailableResponse();
  }

  // A common key across all catalog endpoints prevents changing filters,
  // pages, user agents or endpoint path from evading the shared allowance.
  const key = `public-catalog:${ip}`;
  try {
    const all = await bindings.PUBLIC_CATALOG_BUDGET.limit({ key });
    if (!all.success) return rateLimitedResponse();
    if (kind === "discovery") {
      const discovery = await bindings.PUBLIC_DISCOVERY_BUDGET!.limit({ key });
      if (!discovery.success) return rateLimitedResponse();
    }
    return null;
  } catch {
    // Never fall back to unlimited privileged database reads on quota failure.
    return budgetUnavailableResponse();
  }
}

/**
 * Called only from request-time Next.js API routes. Local unit tests/dev
 * without a Workers runtime may run without the binding, never production.
 */
export async function enforcePublicCatalogBudget(
  request: Request,
  kind: PublicCatalogBudgetKind,
): Promise<Response | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const context = getCloudflareContext();
    return await checkPublicCatalogBudget(
      request,
      kind,
      context.env as PublicCatalogBudgetBindings,
    );
  } catch {
    if (process.env.NODE_ENV !== "production") return null;
    return budgetUnavailableResponse();
  }
}
