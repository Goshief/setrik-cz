import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HOME_SEO } from "./homeCopy";
import { HomeFeedFallback } from "./HomeFeedFallback";
import { HomeFeedView } from "./HomeFeedView";
import { awaitSearchParamsSafe } from "@/lib/awaitSearchParamsSafe";
import { firstQueryValue } from "@/lib/firstQueryValue";
import { parseFeedSort } from "@/lib/feedSort";

export const metadata: Metadata = {
  title: { absolute: HOME_SEO.title },
  description: HOME_SEO.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: HOME_SEO.title,
    description: HOME_SEO.description,
    type: "website",
    locale: "cs_CZ",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_SEO.title,
    description: HOME_SEO.description,
  },
};

type HomeProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Cloudflare Workers Free has a 10 ms CPU limit that OpenNext SSR exceeds on
 * cold starts. The production build prerenders this critical route and the
 * Cloudflare post-build step serves it from Static Assets before the Worker.
 */
export const dynamic = "force-static";

export default async function Home({ searchParams }: HomeProps) {
  const params = await awaitSearchParamsSafe(searchParams);
  const legacySearch = firstQueryValue(params.search);
  if (legacySearch.trim()) {
    redirect(`/hledani?q=${encodeURIComponent(legacySearch.trim())}`);
  }

  return (
    <Suspense fallback={<HomeFeedFallback />}>
      <HomeFeedView
        search=""
        feedSort={parseFeedSort(undefined, {
          page: "home",
          hasSearchQuery: false,
        })}
        page="home"
      />
    </Suspense>
  );
}
