// Checks every next/image "sizes" value against the width the image is drawn at.
//
// A sizes value that is too small makes the browser pick a file with too few
// pixels, so the photo looks soft. One that is too big wastes bytes. The CSS
// sets the real widths, so these values drift when the layout changes.
//
// Usage: start the site (bun run build && bun run start), then
//   bun run check:images [base-url]
// The default base URL is http://localhost:3000. It uses the installed Chrome.

import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const PAGES = ["/", "/product", "/history", "/contact"];
const WIDTHS = [360, 390, 430, 528, 600, 700, 768, 820, 900, 990, 1024, 1100, 1280, 1440, 1600, 1920, 2560];

// The slot may be this much smaller than the drawn width (rounding).
const MIN_RATIO = 0.97;
// Above this, the file is much larger than needed. Reported, not failed.
const WASTE_RATIO = 1.5;

// Images that are knowingly smaller than their drawn width on some screens.
// With object-fit: cover, a photo can be drawn much wider than its box. A
// slot as wide as the drawn photo would add many bytes on phones, so these
// keep the slot of the original site. Lower a ratio only on purpose.
// maxRatio: the timeline postcards share one sizes value, but their photos
// have different shapes, so narrow photos get a larger file than they need.
const ACCEPTED = [
  { match: "lagar_home_v3", minRatio: 0.55, why: "home hero, cover crop on narrow screens" },
  { match: "/images/uses/", minRatio: 0.7, why: "product use photos, cover crop" },
  { match: "/images/history/", minRatio: 0.8, maxRatio: 1.8, why: "timeline postcards, cover crop" },
  { match: "/images/process/", minRatio: 0.65, why: "process steps, cover crop" },
  { match: "footer-olive-harvest", minRatio: 0.4, why: "footer art, cover crop" },
];

function measure() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;height:0;font-size:medium";
  document.body.append(probe);
  // Lengths in sizes use the default font size for em, as the probe does.
  const length = (value) => {
    probe.style.width = value;
    return probe.getBoundingClientRect().width;
  };
  const slotOf = (sizes) => {
    for (const raw of sizes.split(/,(?![^(]*\))/)) {
      const part = raw.trim();
      const match = part.match(/^(\(.*\))\s+(\S+)$/);
      if (match && !matchMedia(match[1]).matches) continue;
      return length(match ? match[2] : part);
    }
    return NaN;
  };
  // Resting scale of the image and its parents (transform and scale).
  const scaleOf = (el) => {
    let scale = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const style = getComputedStyle(e);
      if (style.transform !== "none") {
        const m = new DOMMatrixReadOnly(style.transform);
        scale *= Math.hypot(m.a, m.b);
      }
      if (style.scale !== "none") scale *= parseFloat(style.scale);
    }
    return scale;
  };
  const rows = [];
  for (const img of document.querySelectorAll("img[sizes]")) {
    // Layout size: rotations do not change it, unlike getBoundingClientRect.
    const width = img.offsetWidth;
    const height = img.offsetHeight;
    if (!width || !height) continue;
    const nw = img.naturalWidth || Number(img.getAttribute("width"));
    const nh = img.naturalHeight || Number(img.getAttribute("height"));
    const fit = getComputedStyle(img).objectFit;
    let drawn = width;
    if (nw && nh && fit === "cover") drawn = nw * Math.max(width / nw, height / nh);
    if (nw && nh && fit === "contain") drawn = nw * Math.min(width / nw, height / nh);
    const need = drawn * scaleOf(img);
    const src = decodeURIComponent(img.getAttribute("src").match(/url=([^&]+)/)?.[1] ?? img.getAttribute("src"));
    rows.push({ src, slot: slotOf(img.getAttribute("sizes")), need });
  }
  probe.remove();
  return rows;
}

async function settle() {
  document.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
  const height = document.documentElement.scrollHeight;
  for (let y = 0; y < height; y += 500) {
    scrollTo(0, y);
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  scrollTo(0, 0);
  const loads = [...document.images].map((img) =>
    img.complete ? null : new Promise((resolve) => (img.onload = img.onerror = resolve)),
  );
  await Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, 4000))]);
  await new Promise((resolve) => setTimeout(resolve, 800));
}

const browser = await chromium.launch({ channel: "chrome" });
const worst = new Map();
for (const path of PAGES) {
  const page = await browser.newPage();
  page.setDefaultTimeout(30_000);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
    await page.evaluate(settle);
    for (const row of await page.evaluate(measure)) {
      const ratio = row.slot / row.need;
      const key = `${path} ${row.src}`;
      const entry = worst.get(key) ?? { low: { ratio: Infinity }, high: { ratio: 0 } };
      if (ratio < entry.low.ratio) entry.low = { ratio, width, ...row };
      if (ratio > entry.high.ratio) entry.high = { ratio, width, ...row };
      worst.set(key, entry);
    }
  }
  await page.close();
}
await browser.close();

const describe = ({ ratio, width, slot, need }) =>
  `${ratio.toFixed(2)} at ${width}px (slot ${Math.round(slot)}, drawn ${Math.round(need)})`;
let failures = 0;
for (const [key, { low, high }] of worst) {
  const accepted = ACCEPTED.find((rule) => key.includes(rule.match));
  const floor = accepted?.minRatio ?? MIN_RATIO;
  const ceiling = accepted?.maxRatio ?? WASTE_RATIO;
  if (low.ratio < floor) {
    failures++;
    console.log(`FAIL  ${key}: too small, ${describe(low)}`);
  } else if (high.ratio > ceiling) {
    console.log(`WARN  ${key}: larger than needed, ${describe(high)}`);
  } else {
    console.log(`ok    ${key}: ${low.ratio.toFixed(2)} to ${high.ratio.toFixed(2)}${accepted ? ` (accepted from ${floor}: ${accepted.why})` : ""}`);
  }
}
console.log(failures ? `\n${failures} image(s) need a larger sizes value.` : "\nAll sizes values cover their drawn width.");
process.exit(failures ? 1 : 0);
