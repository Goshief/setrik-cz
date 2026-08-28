import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppNav } from "@/components/AppNav";
import { SiteFooter } from "@/components/SiteFooter";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { AuthProvider } from "@/components/AuthProvider";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
import { HideOnAdmin } from "@/components/HideOnAdmin";
import { AnalyticsProvider } from "@/components/analytics/AnalyticsProvider";
import { HOME_SEO } from "./homeCopy";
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
  CMS_SITE_SETTINGS_KEY,
  parseSiteSettings,
} from "@/lib/cmsSiteSettings";
import { siteOrigin } from "@/lib/siteUrl";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const bundle = await resolveContentEntriesWithStatus([CMS_SITE_SETTINGS_KEY]);
  const settings = parseSiteSettings(bundle.entries[CMS_SITE_SETTINGS_KEY]?.value).settings;

  // On CMS load error keep static HOME_SEO — do not invent empty site config.
  const title = bundle.unavailable ? HOME_SEO.title : settings.name || HOME_SEO.title;
  const description = bundle.unavailable
    ? HOME_SEO.description
    : settings.description || HOME_SEO.description;

  const metadata: Metadata = {
    metadataBase: new URL(siteOrigin()),
    title: {
      default: title,
      template: `%s | ${settings.name || "Šetřík"}`,
    },
    description,
  };

  if (!bundle.unavailable && settings.faviconUrl) {
    metadata.icons = { icon: settings.faviconUrl };
  }
  if (!bundle.unavailable && settings.defaultShareImageUrl) {
    metadata.openGraph = {
      title,
      description,
      images: [{ url: settings.defaultShareImageUrl }],
    };
  }

  return metadata;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  /** Jedna pravda ze serveru — vyhneme se hydration mismatchům (klient četl jinak `NEXT_PUBLIC_*`). */
  const dbConfigured = isSupabaseConfigured();
  const chrome = await resolveContentEntriesWithStatus([
    "chrome.nav.home",
    "chrome.nav.deals",
    "chrome.nav.shopping_list",
    "chrome.nav.shopping_plan",
    "chrome.nav.beans",
    "chrome.footer.legal_label",
    "chrome.footer.note",
    CMS_NAV_ITEMS_KEY,
    CMS_FOOTER_ITEMS_KEY,
    CMS_SITE_SETTINGS_KEY,
  ]);

  const settings = parseSiteSettings(chrome.entries[CMS_SITE_SETTINGS_KEY]?.value).settings;

  const navParsed = parseCmsNavItems(
    chrome.unavailable ? null : chrome.entries[CMS_NAV_ITEMS_KEY]?.value,
    DEFAULT_MAIN_NAV_ITEMS.map((item, index) => {
      const labelKeys = [
        "chrome.nav.home",
        "chrome.nav.deals",
        "chrome.nav.shopping_list",
        "chrome.nav.shopping_plan",
        "chrome.nav.beans",
      ] as const;
      const labelKey = labelKeys[index];
      return {
        ...item,
        label: (labelKey && chrome.entries[labelKey]?.value) || item.label,
      };
    }),
  );

  const footerParsed = parseCmsNavItems(
    chrome.unavailable ? null : chrome.entries[CMS_FOOTER_ITEMS_KEY]?.value,
    DEFAULT_FOOTER_ITEMS.map((item) => ({
      ...item,
      label: chrome.entries["chrome.footer.legal_label"]?.value || item.label,
      href: settings.legalHref || item.href,
    })),
  );

  const navItems = visibleNavItems(navParsed.items).map((item) => ({
    href: item.href,
    label: item.label,
  }));

  const footerLinks = visibleNavItems(footerParsed.items).map((item) => ({
    href: item.href,
    label: item.label,
  }));

  return (
    <html lang="cs">
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex min-h-screen flex-col font-sans antialiased`}
      >
        <AuthProvider>
          <ShoppingListProvider>
            <AnalyticsProvider>
              <HideOnAdmin>
                <AppNav dbConfigured={dbConfigured} navItems={navItems} />
              </HideOnAdmin>
              <main className="flex min-h-0 flex-1 flex-col">{children}</main>
              <HideOnAdmin>
                <SiteFooter
                  legalLabel={chrome.entries["chrome.footer.legal_label"]?.value}
                  note={chrome.entries["chrome.footer.note"]?.value}
                  legalHref={settings.legalHref}
                  links={footerLinks}
                />
              </HideOnAdmin>
            </AnalyticsProvider>
          </ShoppingListProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
