"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import type React from "react";
import { RotateCw } from "lucide-react";
import { T, useLang } from "@/components/lang-provider";
import { CarouselDots } from "@/components/carousel-dots";
import { setCookieChoice, useCookieChoice } from "@/components/cookie-consent";

const facebookVideo =
  "https://www.facebook.com/radiocavado/videos/958077459501528/";
const facebookPost =
  "https://www.facebook.com/jornalnoticiasdebarroselas/posts/pfbid02GHKhRkXeRpSFWmcQxxPHZ3ACVHS64ijjJtxpwYenbpbnhbzHTmjSJZdfTh1xvzHUl";
const coverage = [
  {
    src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(facebookVideo)}&show_text=false&width=400&autoplay=false`,
    kind: "video",
    title: [
      "Rádio Cávado: reportagem no Facebook",
      "Rádio Cávado: Facebook video",
    ],
  },
  {
    src: "https://www.instagram.com/reel/DR7B3uZDJot/embed/",
    kind: "video",
    nativeWidth: 400,
    title: [
      "Rádio Cávado: conversa com António Baptista",
      "Rádio Cávado: a conversation with António Baptista",
    ],
  },
  {
    src: "https://www.instagram.com/p/CXIycnKrNZc/embed/",
    kind: "post",
    nativeWidth: 400,
    title: [
      "Rádio Cávado: 50 anos do lagar",
      "Rádio Cávado: the mill’s 50th anniversary",
    ],
  },
  {
    src: "https://www.instagram.com/p/CXDmIFNqrWl/embed/",
    kind: "post",
    nativeWidth: 400,
    title: [
      "Rádio Barcelos: emissão de aniversário",
      "Rádio Barcelos: anniversary broadcast",
    ],
  },
  {
    src: facebookPostSrc(500),
    kind: "post",
    wide: true,
    title: [
      "Jornal Notícias de Barroselas: publicação no Facebook",
      "Jornal Notícias de Barroselas: Facebook post",
    ],
  },
] as const;

function facebookPostSrc(width: number) {
  return `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(facebookPost)}&show_text=true&width=${width}`;
}

export function MediaCoverage() {
  const { t } = useLang();
  const stripRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const chosen = useRef(0);
  // Track the slide nearest the strip centre. Edge slides cannot reach the
  // centre, so a clicked slide keeps its dot when it shares a scroll stop.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const update = () => {
      const stops = centreStops(strip);
      const best = stops.reduce(
        (found, stop, index) =>
          Math.abs(stop - strip.scrollLeft) <
          Math.abs(stops[found] - strip.scrollLeft)
            ? index
            : found,
        0,
      );
      const keep =
        Math.abs(stops[chosen.current] - stops[best]) < 2
          ? chosen.current
          : best;
      chosen.current = keep;
      setActive(keep);
    };
    update();
    strip.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    return () => {
      strip.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const goTo = (index: number) => {
    const strip = stripRef.current;
    if (!strip) return;
    const target = Math.min(Math.max(index, 0), coverage.length - 1);
    chosen.current = target;
    setActive(target);
    strip.scrollTo({ left: centreStops(strip)[target], behavior: "smooth" });
  };

  return (
    <>
      <div
        ref={stripRef}
        className="oil-media-strip"
        role="region"
        aria-label={t(
          "Cobertura nos media. Deslize para ver as publicações.",
          "Media coverage. Scroll to browse the posts.",
        )}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const direction =
            event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
          if (!direction) return;
          event.preventDefault();
          goTo(active + direction);
        }}
      >
        {coverage.map((item, index) => (
          <Fragment key={item.src}>
            {index > 0 && item.kind !== coverage[index - 1].kind && (
              <span className="oil-media-divider" aria-hidden="true" />
            )}
            <MediaCard
              item={item}
              title={t(item.title[0], item.title[1])}
              reloadLabel={t("Recarregar publicação", "Reload post")}
            />
          </Fragment>
        ))}
      </div>
      <CarouselDots
        count={coverage.length}
        active={active}
        onSelect={goTo}
        labels={{
          previous: t("Publicação anterior", "Previous post"),
          next: t("Publicação seguinte", "Next post"),
          item: (index) =>
            t(`Ir para a publicação ${index + 1}`, `Go to post ${index + 1}`),
        }}
      />
    </>
  );
}

function centreStops(strip: HTMLElement) {
  const max = strip.scrollWidth - strip.clientWidth;
  return Array.from(
    strip.querySelectorAll<HTMLElement>(".oil-media-embed"),
    (card) => {
      const left =
        card.offsetLeft -
        strip.offsetLeft -
        (strip.clientWidth - card.offsetWidth) / 2;
      return Math.min(Math.max(left, 0), max);
    },
  );
}

type CoverageItem = (typeof coverage)[number];

// A paper mat around each embed.
function MediaCard({
  item,
  title,
  reloadLabel,
}: {
  item: CoverageItem;
  title: string;
  reloadLabel: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Facebook and Instagram sometimes show an error page inside the frame. The
  // site cannot read another site's frame, so a button lets the visitor load
  // it again. A new key makes React build a fresh iframe.
  const [loads, setLoads] = useState(0);
  // Meta sets cookies when an embed loads, so embeds wait for consent.
  const consented = useCookieChoice() === "accepted";
  const platform = item.src.includes("instagram.com") ? "Instagram" : "Facebook";

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() =>
      setSize((current) => {
        const width = frame.clientWidth;
        const height = frame.clientHeight;
        return Math.abs(current.width - width) > 1 ||
          Math.abs(current.height - height) > 1
          ? { width, height }
          : current;
      }),
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  let src: string = item.src;
  let style: React.CSSProperties | undefined;
  if ("nativeWidth" in item) {
    // Instagram crowds its layout below 400px. Draw it at full width and
    // scale it down to the frame.
    const scale = size.width / item.nativeWidth;
    style = {
      width: item.nativeWidth,
      height: size.height / scale,
      transform: `scale(${scale})`,
      transformOrigin: "0 0",
    };
  } else if ("wide" in item) {
    // Facebook draws posts at a fixed width between 350 and 750px.
    src = facebookPostSrc(
      Math.min(Math.max(Math.floor(size.width / 20) * 20, 350), 750),
    );
  }

  return (
    <figure
      className={"wide" in item ? "oil-media-embed is-wide" : "oil-media-embed"}
    >
      <div className="oil-media-frame" ref={frameRef}>
        {!consented && (
          <div className="oil-media-consent">
            <p>
              <T
                pt={`Esta publicação vem do ${platform}, que usa cookies.`}
                en={`This post comes from ${platform}, which uses cookies.`}
              />
            </p>
            <button type="button" onClick={() => setCookieChoice("accepted")}>
              <T pt="Aceitar cookies e mostrar" en="Accept cookies and show" />
            </button>
          </div>
        )}
        {consented && size.width > 0 && (
          <iframe
            key={loads}
            src={src}
            style={style}
            title={title}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
          />
        )}
        {consented && (
          <button
            type="button"
            className="oil-media-reload"
            aria-label={reloadLabel}
            title={reloadLabel}
            onClick={() => setLoads((count) => count + 1)}
          >
            <RotateCw size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </figure>
  );
}
