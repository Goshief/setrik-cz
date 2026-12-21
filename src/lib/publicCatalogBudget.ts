import { budgetUnavailableResponse, checkPublicCatalogBudget, type PublicCatalogBudgetBindings, type PublicCatalogBudgetKind } from "./catalogBudgetCore";
export * from "./catalogBudgetCore";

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
