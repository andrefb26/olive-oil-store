import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Content Security Policy for every page.
// The pages are static. A nonce CSP needs dynamic rendering, so it is not used.
// A hash CSP cannot cover the inline scripts that Next.js writes into each page.
// So scripts and styles keep 'unsafe-inline', and the other directives stay strict:
// no third-party scripts, no plugins, no <base> change, no framing of the site,
// and forms post only to this site.
const contentSecurityPolicy = [
  "default-src 'self'",
  // React needs eval in development only, for its error overlays.
  // Cloudflare Web Analytics (turned on in the dashboard) injects its beacon
  // from static.cloudflareinsights.com and reports to cloudflareinsights.com.
  // Turnstile (the "are you human?" check) loads from and frames challenges.cloudflare.com.
  `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  // MapLibre loads map tiles, glyphs, and styles from OpenFreeMap.
  "connect-src 'self' https://tiles.openfreemap.org https://cloudflareinsights.com",
  // MapLibre runs its worker from /vendor/maplibre.
  "worker-src 'self' blob:",
  // The press section embeds Facebook and Instagram posts. Facebook can
  // redirect a plugin to a regional host, so all its subdomains are allowed.
  "frame-src https://*.facebook.com https://www.instagram.com https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  // The order form's server action redirects to ifthenpay's card page, hosted
  // by its processor Lemonway (PaymentUrl in ifthenpay's API sample).
  "form-action 'self' https://webkit.lemonway.fr",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // Production only: with `next dev --experimental-https`, the browser would
  // keep HTTPS-only for localhost and break other local projects.
  // It does not cover subdomains, because their HTTPS setup is not known.
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000" }]),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // unload=() also stops the unload handlers that the Facebook and
    // Instagram frames add, so the back/forward cache can keep the page.
    value:
      "camera=(), microphone=(), geolocation=(), browsing-topics=(), unload=()",
  },
  // Popups from the Facebook and Instagram embeds (share, login) keep working.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "192.168.1.109"],
  images: {
    // Extra small widths (160, 192, 320, 512) so the browser can pick a file
    // close to the rendered size for small and medium images.
    imageSizes: [32, 48, 64, 96, 128, 160, 192, 256, 320, 384, 512],
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Staff and customer pages never belong in a shared cache.
      { source: "/(admin|account|order|checkout|cart)/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default nextConfig;

// Lets `next dev` read the Cloudflare bindings in wrangler.jsonc (getCloudflareContext).
import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
