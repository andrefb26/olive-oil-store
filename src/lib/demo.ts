// Demo mode: set NEXT_PUBLIC_DEMO_MODE="true" (at build time) on a public demo.
// It shows a "demo" badge on every page and asks search engines not to index the site.
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
