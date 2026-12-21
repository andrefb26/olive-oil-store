"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { T } from "@/components/lang-provider";
import "./cookie-consent.css";

// The only optional cookies on the site come from the Facebook and Instagram
// posts on the product page (Meta). Cloudflare Web Analytics sets no cookies, so it
// does not wait for consent.
// ponytail: one yes/no choice, because there is one optional category. Add
// categories when a second kind of optional cookie arrives.

type Choice = "accepted" | "rejected";

const STORAGE_KEY = "lagar-cookie-consent";

const listeners = new Set<() => void>();
// Fallback when the browser blocks storage (some private modes): the choice
// lasts until the page reloads.
let memoryChoice: Choice | null = null;
let preferencesOpen = false;

function readChoice(): Choice | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "accepted" || stored === "rejected") return stored;
  } catch {}
  return memoryChoice;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the choice.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setCookieChoice(choice: Choice) {
  memoryChoice = choice;
  try {
    window.localStorage.setItem(STORAGE_KEY, choice);
  } catch {}
  preferencesOpen = false;
  notify();
}

/** The visitor's choice. Null until they choose, and on the server. */
export function useCookieChoice(): Choice | null {
  return useSyncExternalStore(subscribe, readChoice, () => null);
}

function useBannerOpen() {
  return useSyncExternalStore(
    subscribe,
    () => preferencesOpen || readChoice() === null,
    () => false,
  );
}

/** Opens the banner again, so the visitor can change their choice. */
export function CookiePreferencesButton({ children }: { children: ReactNode }) {
  return (
    <button
      type="button"
      className="cookie-preferences-button"
      onClick={() => {
        preferencesOpen = true;
        notify();
      }}
    >
      {children}
    </button>
  );
}

export function CookieBanner() {
  const open = useBannerOpen();
  if (!open) return null;

  return (
    <section
      className="cookie-banner"
      aria-labelledby="cookie-banner-title"
    >
      <h2 id="cookie-banner-title" className="cookie-banner-title">
        <T pt="Cookies" en="Cookies" />
      </h2>
      <p>
        <T
          pt={
            <>
              Só usamos cookies opcionais para mostrar as publicações do
              Facebook e do Instagram na página do produto. Se recusar, o site
              funciona na mesma. Saiba mais na{" "}
              <Link href="/privacy#privacy-cookies">política de privacidade</Link>.
            </>
          }
          en={
            <>
              We use optional cookies only to show the Facebook and Instagram
              posts on the product page. If you refuse, the site still works.
              Read more in our{" "}
              <Link href="/privacy#privacy-cookies">privacy policy</Link>.
            </>
          }
        />
      </p>
      {/* Refusing is as easy as accepting: same size, side by side. */}
      <div className="cookie-banner-actions">
        <button
          type="button"
          className="cookie-refuse"
          onClick={() => setCookieChoice("rejected")}
        >
          <T pt="Recusar" en="Refuse" />
        </button>
        <button
          type="button"
          className="cookie-accept"
          onClick={() => setCookieChoice("accepted")}
        >
          <T pt="Aceitar" en="Accept" />
        </button>
      </div>
    </section>
  );
}
