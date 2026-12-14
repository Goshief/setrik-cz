import type { CSSProperties } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppNav } from "@/components/AppNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PrivacyConsent } from "@/components/PrivacyConsent";
import { PwaInstall } from "@/components/PwaInstall";
import { SetrikAssistant } from "@/components/SetrikAssistant";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { PriceAlertBell } from "@/components/PriceAlertBell";
import { AuthProvider } from "@/components/AuthProvider";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
import { HOME_SEO } from "./homeCopy";
import {
  DEFAULT_FOOTER_ITEMS,
  DEFAULT_MAIN_NAV_ITEMS,
} from "@/lib/cmsNavigation";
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

function SnowfallSides() {
  return (
    <div className="snowfall-sides" aria-hidden="true">
      {Array.from({ length: 22 }, (_, index) => {
        const position = (index * 47 + 13) % 100;
        const edgeDistance = Math.min(position, 100 - position);
        const edgeEmphasis = Math.max(0, 1 - edgeDistance / 55);
        const style: CSSProperties & { "--snow-drift": string } = {
          left: `${position}%`,
          fontSize: index % 4 === 0 ? `${36 + ((index * 3) % 13)}px` : `${8 + ((index * 5) % 8)}px`,
          opacity: index % 4 === 0 ? 0.72 + edgeEmphasis * 0.16 : 0.28 + edgeEmphasis * 0.35 + ((index % 3) * 0.06),
          animationDuration: `${18 + ((index * 7) % 14)}s`,
          animationDelay: `-${(index * 11) % 29}s`,
          "--snow-drift": `${((index % 7) - 3) * 12}px`,
        };
        return (
          <span className="snowfall-flake" key={index} style={style}>
            {index % 4 === 0 ? "❄" : "·"}
          </span>
        );
      })}
    </div>
  );
}
/**
 * Emergency DB circuit breaker.
 *
 * Global layout and metadata must not read CMS tables while the primary
 * database is resource exhausted. Static registry defaults keep the public
 * shell available without turning every page request into a PostgREST query.
 * CMS-backed chrome can be restored after database health is stable.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/setrik-logo.svg",
    apple: "/setrik-logo.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Šetřík",
  },
  title: {
    default: HOME_SEO.title,
    template: "%s | Šetřík",
  },
  description: HOME_SEO.description,
};

export const viewport: Viewport = {
  themeColor: "#0f7b2a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const dbConfigured = isSupabaseConfigured();

  const navItems = DEFAULT_MAIN_NAV_ITEMS.map((item) => ({
    href: item.href,
    label: item.label,
  }));
  const footerLinks = DEFAULT_FOOTER_ITEMS.map((item) => ({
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
            <div className="contents" data-site-chrome>
            <SnowfallSides />
            <AppNav dbConfigured={dbConfigured} navItems={navItems} />
            <PriceAlertBell />
            </div>
            <main className="flex min-h-0 flex-1 flex-col">{children}</main>
            <div className="contents" data-site-chrome>
            <SiteFooter links={footerLinks} />
            <PwaInstall />
            <SetrikAssistant />
            </div>
            <PrivacyConsent />
          </ShoppingListProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
