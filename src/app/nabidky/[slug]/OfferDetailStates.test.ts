import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import OfferDetailError from "./error";
import OfferDetailLoading from "./loading";
import OfferDetailNotFound from "./not-found";

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("offer detail route states", () => {
  it("zobrazuje srozumitelný průběžný stav načítání", () => {
    const html = renderToStaticMarkup(createElement(OfferDetailLoading));

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('data-testid="offer-detail-loading-state"');
    expect(html).toContain("Načítáme detail nabídky");
  });

  it("serverový detail při každém přímém otevření odvodí ID ze slug a načte právě tento řádek", () => {
    const page = source("./page.tsx");
    expect(page).toContain("parseOfferIdFromSlugParam(slug)");
    expect(page).toContain("loadCachedOfferDetail(offerId, todayYmd)");
    expect(page).toContain("slug !== vm.identity.canonicalSlug");
    expect(page).toContain("permanentRedirect(vm.identity.canonicalPath)");
  });

  it("veřejný detail neblokuje Cloudflare stream čtením session cookies", () => {
    const loader = source("../../../lib/loadOfferDetail.ts");
    const comparable = source("../../../lib/fetchSameProductOffersForDetail.ts");
    const publicClient = source("../../../lib/supabase/public.ts");
    expect(loader).toContain("getSupabaseAdmin");
    expect(loader).toContain("toPublicOffer");
    expect(loader).not.toContain("createServerSupabaseClient");
    expect(comparable).toContain("createPublicSupabaseClient");
    expect(comparable).toContain(".limit(candidateLimit)");
    expect(publicClient).toContain("getSupabaseAdmin");
    const adminClient = source("../../../lib/supabaseAdmin.ts");
    expect(adminClient).toContain("createResilientFetch");
    expect(adminClient).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(publicClient).not.toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(publicClient).not.toContain("next/headers");
  });

  it("nenalezená nabídka vede zpět na uživatelskou homepage", () => {
    const html = renderToStaticMarkup(createElement(OfferDetailNotFound));
    expect(html).toContain('data-testid="offer-detail-not-found-state"');
    expect(html).toContain("Nabídka nebyla nalezena");
    expect(html).toContain('href="/"');
  });

  it("chyba načtení nabízí bezpečný retry i návrat domů", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailError, { reset: () => undefined }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-testid="offer-detail-error-state"');
    expect(html).toContain("Zkusit znovu");
    expect(html).toContain('href="/"');
  });
});

describe("legacy offer route contract", () => {
  it("loads the exact ID and redirects only to its canonical identity", () => {
    const legacy = source("../../nabidka/[id]/page.tsx");
    expect(legacy).toContain("loadOfferDetailById(id)");
    expect(legacy).toContain(
      "redirect(result.viewModel.identity.canonicalPath)",
    );
    expect(legacy).toContain(
      'result.kind === "not_found" || result.kind === "unavailable"',
    );
    expect(legacy).toContain("notFound()");
  });
});
