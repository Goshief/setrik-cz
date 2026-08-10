import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { resolveContentEntriesWithStatus } from "@/lib/content";
import {
  CMS_FOOTER_ITEMS_KEY,
  CMS_NAV_ITEMS_KEY,
  DEFAULT_FOOTER_ITEMS,
  DEFAULT_MAIN_NAV_ITEMS,
  parseCmsNavItems,
  visibleNavItems,
} from "@/lib/cmsNavigation";
import {
  CMS_HOME_BLOCKS_KEY,
  enabledHomeBlocks,
  parseHomeBlocks,
} from "@/lib/cmsHomepageBlocks";
import {
  CMS_SITE_SETTINGS_KEY,
  parseSiteSettings,
} from "@/lib/cmsSiteSettings";

export const metadata = {
  title: "Náhled konceptu | Administrace",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams?: Promise<{ cesta?: string; preview?: string }>;
};

/**
 * Admin-only draft preview. Anonymous public never receives preview=true.
 */
export default async function AdminContentPreviewPage({ searchParams }: Props) {
  await requireAdminPage("/admin/nahled");
  const params = (await searchParams) ?? {};
  const path = params.cesta?.startsWith("/") ? params.cesta : "/";

  const bundle = await resolveContentEntriesWithStatus(
    [
      CMS_NAV_ITEMS_KEY,
      CMS_FOOTER_ITEMS_KEY,
      CMS_HOME_BLOCKS_KEY,
      CMS_SITE_SETTINGS_KEY,
      "chrome.footer.note",
      "home.landing.hero_title",
      "home.landing.hero_subtitle",
      "home.landing.hero_cta",
      "home.landing.feed_title",
      "home.landing.feed_lead",
      "home.landing.footer_note",
    ],
    { preview: true },
  );

  const settings = parseSiteSettings(bundle.entries[CMS_SITE_SETTINGS_KEY]?.value).settings;
  const nav = visibleNavItems(
    parseCmsNavItems(bundle.entries[CMS_NAV_ITEMS_KEY]?.value, DEFAULT_MAIN_NAV_ITEMS).items,
  );
  const footer = visibleNavItems(
    parseCmsNavItems(bundle.entries[CMS_FOOTER_ITEMS_KEY]?.value, DEFAULT_FOOTER_ITEMS).items,
  );
  const blocks = enabledHomeBlocks(
    parseHomeBlocks(bundle.entries[CMS_HOME_BLOCKS_KEY]?.value).doc,
  );
  const hero = blocks.find((block) => block.type === "hero");
  const feed = blocks.find((block) => block.type === "feed");
  const note = blocks.find((block) => block.type === "note");

  return (
    <div style={{ maxWidth: 920, margin: "0 auto", padding: "24px 16px", fontFamily: "system-ui, sans-serif" }}>
      <p style={{ color: "#6f4b08", background: "#fff0cd", padding: "10px 12px", borderRadius: 8 }}>
        Náhled konceptu (jen pro administrátory). Veřejný web tyto koncepty nevidí.
        {bundle.unavailable ? " CMS data momentálně nedostupná — zobrazeny registry defaulty." : ""}
      </p>
      <p>
        Cesta: <code>{path}</code> ·{" "}
        <Link href="/admin">Zpět do administrace</Link> ·{" "}
        <Link href={path}>Otevřít veřejnou stránku</Link>
      </p>

      <h1>{settings.name}</h1>
      <p>{settings.description}</p>

      <h2>Menu (koncept)</h2>
      <ul>
        {nav.map((item) => (
          <li key={item.id}>
            {item.label} → {item.href}
          </li>
        ))}
      </ul>

      <h2>Homepage bloky (koncept)</h2>
      <article style={{ border: "1px solid #dfe7e2", borderRadius: 12, padding: 16, marginBottom: 12 }}>
        <h3>{hero?.title ?? bundle.entries["home.landing.hero_title"]?.value}</h3>
        <p>{hero?.subtitle ?? bundle.entries["home.landing.hero_subtitle"]?.value}</p>
        <p>
          CTA: {hero?.ctaLabel ?? bundle.entries["home.landing.hero_cta"]?.value} (
          {hero?.ctaHref ?? "/hledani"})
        </p>
      </article>
      <article style={{ border: "1px solid #dfe7e2", borderRadius: 12, padding: 16, marginBottom: 12 }}>
        <h3>{feed?.title ?? bundle.entries["home.landing.feed_title"]?.value}</h3>
        <p>{feed?.subtitle ?? bundle.entries["home.landing.feed_lead"]?.value}</p>
      </article>
      <p>{note?.text ?? bundle.entries["home.landing.footer_note"]?.value}</p>

      <h2>Patička (koncept)</h2>
      <ul>
        {footer.map((item) => (
          <li key={item.id}>
            {item.label} → {item.href}
          </li>
        ))}
      </ul>
      <p>{bundle.entries["chrome.footer.note"]?.value}</p>
    </div>
  );
}
