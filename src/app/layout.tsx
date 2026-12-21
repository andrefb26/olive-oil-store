import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import "./content-alignment.css";
import "./typography.css";
import "./shop.css";
import "./a11y.css";
import { LanguageProvider } from "@/components/lang-provider";
import { SkipLink } from "@/components/skip-link";
import { SiteNav } from "@/components/site-nav";
import { SiteFooter } from "@/components/site-footer";
import { CookieBanner } from "@/components/cookie-consent";
import { DemoBanner } from "@/components/demo-banner";
import { DEMO_MODE } from "@/lib/demo";
import { SITE_URL } from "@/lib/site-url";
import { homeFontVariables } from "./home-fonts";

// DM Sans shows only in the footer, below the fold. Do not preload it, so its
// file does not compete with the hero image for bandwidth.
const fontBody = DM_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  display: "swap",
  preload: false,
});


import type { Viewport } from "next";

// A full page load (for example a reload) starts at the top, so the nav renders in its big form
// without animating. The browser reads this mode when the old page unloads, so set it on pagehide.
// Restoration goes back to "auto" after load, so in-app back/forward still restores position.
const loadAtTopScript = `(function(){try{addEventListener("pagehide",function(){history.scrollRestoration="manual";});addEventListener("load",function(){setTimeout(function(){history.scrollRestoration="auto";},0);},{once:true});}catch(e){}})();`;

export const viewport: Viewport = {
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...(DEMO_MODE ? { robots: { index: false, follow: false } } : {}),
  title: "Lagar de Azeite de Cossourado",
  description:
    "Azeite virgem produzido em Cossourado, Barcelos, no coração do Minho. Tradição familiar desde 1971.",
  // The icons live in public/, so their addresses never change. Google
  // recommends a stable favicon address, and many crawlers ask for
  // /favicon.ico directly. favicon.ico holds 16, 32 and 48px versions of
  // icon.png.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.png", type: "image/png", sizes: "256x256" },
    ],
    apple: { url: "/apple-icon.png", sizes: "180x180" },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt"
      className={`${fontBody.variable} ${homeFontVariables} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: loadAtTopScript }} />
      </head>
      <body>
        <LanguageProvider>
          <SkipLink />
          <SiteNav />
          <main id="main-content">{children}</main>
          <SiteFooter />
          <CookieBanner />
          <DemoBanner />
        </LanguageProvider>
      </body>
    </html>
  );
}
