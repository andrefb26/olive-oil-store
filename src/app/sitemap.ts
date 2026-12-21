import type { MetadataRoute } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SITE_URL } from "@/lib/site-url";

// One entry per page. lastModified, changeFrequency and priority are left out:
// Google ignores the last two, and a build date is not a real content date.
export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(pageMetadata).map(({ path }) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
