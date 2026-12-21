"use client";

import {
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { T, useLang } from "@/components/lang-provider";
import { PostcardFace } from "@/components/postcard-face";
import { usePostcardGesture } from "@/hooks/use-postcard-gesture";

type Props = {
  year: string;
  tint: string;
  tintAlt: string;
  /** Resting rotation in degrees. Positive leans right, negative leans left. */
  tilt?: number;
  vintage?: number;
  /** Photo on the card. Without it, the card shows a placeholder. */
  photo?: { src: string; alt: { pt: string; en: string } };
  /** Short text on the bottom strip. */
  caption?: { pt: string; en: string };
  /** The next/image sizes value for the photo. See PostcardFace. */
  photoSizes: string;
};

export function PostcardReveal({
  year,
  tint,
  tintAlt,
  tilt = -2,
  vintage = 0,
  photo,
  caption,
  photoSizes,
}: Props) {
  const { t } = useLang();
  const { ref, style: gestureStyle } = usePostcardGesture();
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    // Finished when the card's top edge is 65% down the screen, before the
    // milestone is centred on screen.
    offset: ["start end", "start 65%"],
  });

  const y = useTransform(scrollYProgress, [0, 1], [100, 0]);
  const rotateX = useTransform(scrollYProgress, [0, 1], [28, 0]);
  const rotateZ = useTransform(scrollYProgress, [0, 1], [tilt * 2.5, tilt]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.88, 1]);

  const sepia = vintage * 0.5;
  const saturate = 1 - vintage * 0.4;
  const contrast = 1 - vintage * 0.12;
  const brightness = 1 + vintage * 0.05;
  const imgFilter =
    vintage > 0
      ? `sepia(${sepia}) saturate(${saturate}) contrast(${contrast}) brightness(${brightness})`
      : undefined;

  const cardBg =
    vintage > 0
      ? `oklch(${99 - vintage * 8}% ${vintage * 0.035} 78)`
      : undefined;

  return (
    <LazyMotion features={domAnimation} strict>
      <div
        ref={ref}
        className="postcard-scene"
        style={{ "--vintage": vintage } as React.CSSProperties}
      >
        <m.div style={gestureStyle}>
          <m.div
            className="postcard"
            style={{
              ...(reduceMotion
                ? { rotateZ: tilt }
                : { y, rotateX, rotateZ, scale }),
              transformOrigin: "center bottom",
              ...(cardBg ? { backgroundColor: cardBg } : {}),
            }}
          >
            <PostcardFace
              year={year}
              imgStyle={{
                background: `linear-gradient(145deg, ${tint}, ${tintAlt})`,
                filter: imgFilter,
              }}
              label={
                <>
                  <T pt="Fotografia" en="Photograph" /> · {year}
                </>
              }
              photo={
                photo && { src: photo.src, alt: t(photo.alt.pt, photo.alt.en) }
              }
              caption={caption && <T pt={caption.pt} en={caption.en} />}
              photoSizes={photoSizes}
            />
          </m.div>
        </m.div>
      </div>
    </LazyMotion>
  );
}
