"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState, type CSSProperties } from "react";
import { T, useLang } from "@/components/lang-provider";
import { NavShopLinks } from "@/components/shop/nav-shop-links";
import { useMobileMenu } from "@/hooks/use-mobile-menu";
import { BUSINESS, OPENING_HOURS, hoursLine } from "@/lib/business";
import "./mobile-menu.css";

const NAV_ITEMS = [
  { href: "/", pt: "Início", en: "Home" },
  { href: "/product", pt: "Produto", en: "Product" },
  { href: "/history", pt: "História", en: "History" },
  { href: "/contact", pt: "Contactos", en: "Contact" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SiteNav() {
  const pathname = usePathname();
  const { lang, setLang, t } = useLang();
  const [shrunk, setShrunk] = useState(false);
  const [viewingFooter, setViewingFooter] = useState(false);
  const {
    open: menuOpen,
    toggle: toggleMenu,
    close: closeMenu,
    showBranch,
    navRef,
    menuRef,
    burgerRef,
  } = useMobileMenu(pathname);

  useEffect(() => {
    const onScroll = () => {
      setShrunk(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    const footer = document.querySelector(".site-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => {
      setViewingFooter(entry.isIntersecting);
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, [pathname]);

  // iOS Safari tints the area under its toolbar with the body colour. Switch
  // it to the grass colour only while the footer art fills the bottom edge.
  useEffect(() => {
    const art = document.querySelector(".footer-harvest-art");
    if (!art) return;
    const root = document.documentElement;
    const observer = new IntersectionObserver(
      ([entry]) => root.classList.toggle("at-footer-art", entry.isIntersecting),
      { rootMargin: "0px 0px -25% 0px" },
    );
    observer.observe(art);
    return () => {
      observer.disconnect();
      root.classList.remove("at-footer-art");
    };
  }, [pathname]);

  return (
    <>
      <nav
        ref={navRef}
        className={`site-nav${shrunk ? " shrunk" : ""}${menuOpen ? " menu-open" : ""}${viewingFooter && !menuOpen ? " footer-hidden" : ""}`}
        inert={viewingFooter && !menuOpen}
      >
        <Link href="/" className="nav-logo" aria-label="Lagar de Azeite de Cossourado">
          <Image
            className="nav-logo-image"
            src="/images/logo-cossourado.png"
            alt=""
            width={453}
            height={220}
            // The logo shows at 122 CSS px wide at most. Without sizes the
            // browser takes the 2x file (1080 px wide).
            sizes="122px"
            // On phones the logo is the largest element in the first view
            // (the LCP) of the home and product pages, so it loads first.
            loading="eager"
            fetchPriority="high"
          />
        </Link>
        <ul className="nav-links">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={active ? "active" : undefined}
                  aria-current={active ? "page" : undefined}
                >
                  <T pt={item.pt} en={item.en} />
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="nav-lang">
          <NavShopLinks />
          <div
            className="nav-lang-buttons"
            role="group"
            aria-label={t("Idioma", "Language")}
          >
          <button
            type="button"
            className={`lang-btn${lang === "pt" ? " active" : ""}`}
            aria-pressed={lang === "pt"}
            onClick={() => setLang("pt")}
          >
            PT
          </button>
          <button
            type="button"
            className={`lang-btn${lang === "en" ? " active" : ""}`}
            aria-pressed={lang === "en"}
            onClick={() => setLang("en")}
          >
            EN
          </button>
          </div>
        </div>
        <NavShopLinks className="nav-shop nav-shop-mobile" />
        <button
          ref={burgerRef}
          type="button"
          className={`nav-burger${menuOpen ? " open" : ""}`}
          onClick={toggleMenu}
          aria-label="Menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

      <div
        id="mobile-menu"
        ref={menuRef}
        className={`mobile-menu${menuOpen ? " open" : ""}`}
        inert={!menuOpen}
      >
        {showBranch && (
          <Image
            className="mobile-menu-branch"
            src="/images/products/olive_tree_branch.png"
            alt=""
            aria-hidden="true"
            width={1920}
            height={819}
            // CSS width is min(78vw, 28rem); the menu is hidden from 991px.
            sizes="(max-width: 640px) 78vw, 500px"
            fetchPriority="low"
          />
        )}
        <div className="mobile-menu-inner">
          <ul className="mobile-menu-links">
            {NAV_ITEMS.map((item, i) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} style={{ "--i": i } as CSSProperties}>
                  <Link
                    href={item.href}
                    className={active ? "active" : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMenu}
                  >
                    <span className="mobile-menu-label">
                      <T pt={item.pt} en={item.en} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mobile-menu-meta">
            <div className="mobile-menu-group">
              <p className="mobile-menu-label-small">
                <T pt="Idioma" en="Language" />
              </p>
              <div
                className="mobile-menu-lang"
                role="group"
                aria-label={t("Idioma", "Language")}
              >
                <button
                  type="button"
                  lang="pt"
                  className={lang === "pt" ? "active" : undefined}
                  aria-pressed={lang === "pt"}
                  onClick={() => setLang("pt")}
                >
                  Português
                </button>
                <button
                  type="button"
                  lang="en"
                  className={lang === "en" ? "active" : undefined}
                  aria-pressed={lang === "en"}
                  onClick={() => setLang("en")}
                >
                  English
                </button>
              </div>
            </div>
            <div className="mobile-menu-group">
              <p className="mobile-menu-label-small">
                <T pt="Visite-nos" en="Visit us" />
              </p>
              {Object.values(BUSINESS.phones).map((phone) => (
                <a
                  key={phone.e164}
                  className="mobile-menu-phone"
                  href={`tel:${phone.e164}`}
                >
                  {phone.display}
                </a>
              ))}
              <span className="mobile-menu-hours">
                {OPENING_HOURS.map((period, i) => (
                  <Fragment key={period.short.en}>
                    {i > 0 && <br />}
                    <T {...hoursLine(period)} />
                  </Fragment>
                ))}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
