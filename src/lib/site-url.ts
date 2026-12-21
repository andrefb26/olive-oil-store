// The public address of the website, for canonical URLs, the sitemap,
// robots.txt, link previews and structured data.
//
// The official address is the www host. lagar-demo.example (no www)
// redirects to it, so search engines must see only the www address.
//
// NEXT_PUBLIC_SITE_URL overrides it at build time, for example for a test
// domain. A value without a scheme (for example "www.example.pt") gets https://.
const OFFICIAL_URL = "https://www.lagar-demo.example";

function siteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL?.trim() || OFFICIAL_URL;
  const withScheme = /^https?:\/\//.test(url) ? url : `https://${url}`;
  return new URL(withScheme).origin;
}

export const SITE_URL = siteUrl();
