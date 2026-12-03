import type { CSSProperties } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppNav } from "@/components/AppNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PrivacyConsent } from "@/components/PrivacyConsent";
import { PwaInstall } from "@/components/PwaInstall";
import { SetrikAssistant } from "@/components/SetrikAssistant";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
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
      {(["left", "right"] as const).map((side) => (
        <div className={`snowfall-rail snowfall-rail--${side}`} key={side}>
          {Array.from({ length: 16 }, (_, index) => {
            const position = (index * 37 + 13) % 100;
            const style: CSSProperties & { "--snow-drift": string } = {
              left: `${position}%`,
              width: 2 + ((index * 3) % 4),
              height: 2 + ((index * 3) % 4),
              opacity: 0.42 + ((index % 5) * 0.1),
              animationDuration: `${14 + ((index * 7) % 15)}s`,
              animationDelay: `-${(index * 11) % 27}s`,
              "--snow-drift": `${((index % 7) - 3) * 8}px`,
            };
            return <span className="snowfall-flake" key={index} style={style} />;
          })}
        </div>
      ))}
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
            <SnowfallSides />
            <AppNav dbConfigured={dbConfigured} navItems={navItems} />
            <main className="flex min-h-0 flex-1 flex-col">{children}</main>
            <SiteFooter links={footerLinks} />
            <PrivacyConsent />
            <PwaInstall />
            <SetrikAssistant />
          </ShoppingListProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
