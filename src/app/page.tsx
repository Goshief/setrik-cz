import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HOME_SEO } from "./homeCopy";
import { HomeFeedFallback } from "./HomeFeedFallback";
import { HomeFeedView } from "./HomeFeedView";
import { awaitSearchParamsSafe } from "@/lib/awaitSearchParamsSafe";
import { firstQueryValue } from "@/lib/firstQueryValue";
import { parseFeedSort } from "@/lib/feedSort";
import { resolveContentEntries } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const content = await resolveContentEntries(["home.meta.title", "home.meta.description"]);
  const title = content["home.meta.title"].seoTitle || content["home.meta.title"].value || HOME_SEO.title;
  const description = content["home.meta.title"].seoDescription || content["home.meta.description"].value || HOME_SEO.description;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "cs_CZ",
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

type HomeProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** Vždy čerstvý render — jinak může prohlížeč / CDN držet starou verzi domovské stránky. */
export const dynamic = "force-dynamic";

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
