"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/lang-provider";

type Props = {
  name: ProductPhotoName;
  alt: readonly [string, string];
};

// Angled view at rest. On card hover it turns to the front view. On touch
// screens there is no hover, so the photo turns to the front view while it
// crosses the middle of the screen and back to the angled view after.
// The photos have transparent backgrounds, so they sit on the card tint with
// no blend mode. iOS Safari did not blend them reliably.
export function ProductPhoto({ name, alt }: Props) {
  const { t } = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(false);
  const photo = PHOTOS[name];
  const sizes = `${photo.width}px`;

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(hover: none)").matches) return;
    // The band is the middle 30% of the screen.
    const observer = new IntersectionObserver(
      ([entry]) => setFront(entry.isIntersecting),
      { rootMargin: "-35% 0px -35% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="oil-product-photo"
      data-photo={name}
      data-view={front ? "front" : undefined}
    >
      <Image
        src={`/images/products/${name}-angle.png`}
        alt={t(alt[0], alt[1])}
        width={395}
        height={500}
        sizes={sizes}
        className="oil-product-photo-rest"
      />
      <Image
        src={`/images/products/${name}.png`}
        alt=""
        aria-hidden="true"
        width={395}
        height={500}
        sizes={sizes}
        className="oil-product-photo-hover"
      />
    </div>
  );
}

// Widest drawn width of each product in CSS px, for the next/image sizes
// value. The photo box is about 286px tall at every screen width, the files
// are cropped tight and use object-fit: contain, so each product shows at a
// fixed width. Update it if the card height or a photo changes.
// Check: npm run check:images
const PHOTOS = {
  "bottle-075l": { width: 62 },
  "bottle-2l": { width: 96 },
  "jug-5l": { width: 218 },
} satisfies Record<string, { width: number }>;

type ProductPhotoName = keyof typeof PHOTOS;
