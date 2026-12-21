"use client";

import { useEffect, useRef } from "react";
import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import "./home-contact-map.css";
import { T, useLang } from "@/components/lang-provider";
import { DirectionsTrigger } from "@/components/directions-popup";
import { BUSINESS } from "@/lib/business";

// Lagar de Azeite de Cossourado. The home and contact pages both show this map.
const LAGAR: [number, number] = [BUSINESS.geo.lng, BUSINESS.geo.lat];

const placeName = ["coalesce", ["get", "name:pt"], ["get", "name"]];

// Map style drawn in the site palette: cream land, olive groves, soft gold roads.
const style: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    base: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
  },
  sky: {
    "sky-color": "#eef0e2",
    "horizon-color": "#f3efe0",
    "fog-color": "#f3efe0",
    "sky-horizon-blend": 0.9,
    "horizon-fog-blend": 0.9,
    "fog-ground-blend": 0.35,
    "atmosphere-blend": 0,
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#eeecd9" } },
    {
      id: "farmland",
      type: "fill",
      source: "base",
      "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["farmland", "grass"]]],
      paint: { "fill-color": "#e2e5c6" },
    },
    {
      id: "wood",
      type: "fill",
      source: "base",
      "source-layer": "landcover",
      filter: ["==", ["get", "class"], "wood"],
      paint: { "fill-color": "#c3cfa3", "fill-opacity": 0.95 },
    },
    {
      id: "park",
      type: "fill",
      source: "base",
      "source-layer": "park",
      paint: { "fill-color": "#d6dcbc" },
    },
    {
      id: "village",
      type: "fill",
      source: "base",
      "source-layer": "landuse",
      filter: ["==", ["get", "class"], "residential"],
      paint: { "fill-color": "#ece4d0" },
    },
    {
      id: "water",
      type: "fill",
      source: "base",
      "source-layer": "water",
      paint: { "fill-color": "#c9d8cc" },
    },
    {
      id: "river",
      type: "line",
      source: "base",
      "source-layer": "waterway",
      paint: { "line-color": "#bccfc2", "line-width": 1.4 },
    },
    {
      id: "paths",
      type: "line",
      source: "base",
      "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["path", "track"]]],
      paint: {
        "line-color": "#c7bd9c",
        "line-width": 1,
        "line-dasharray": [2, 2],
      },
    },
    {
      id: "roads-minor",
      type: "line",
      source: "base",
      "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["minor", "service"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#fbf8ee",
        "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.5, 17, 7],
      },
    },
    {
      id: "roads-major",
      type: "line",
      source: "base",
      "source-layer": "transportation",
      filter: [
        "in",
        ["get", "class"],
        ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary"]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#dcc58d",
        "line-width": ["interpolate", ["linear"], ["zoom"], 13, 2.5, 17, 11],
      },
    },
    {
      id: "rail",
      type: "line",
      source: "base",
      "source-layer": "transportation",
      filter: ["==", ["get", "class"], "rail"],
      paint: {
        "line-color": "#b9b29a",
        "line-width": 1.2,
        "line-dasharray": [3, 2],
      },
    },
    {
      id: "buildings",
      type: "fill-extrusion",
      source: "base",
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-extrusion-color": "#e7decb",
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 5],
        "fill-extrusion-opacity": 0.85,
      },
    },
    {
      id: "road-names",
      type: "symbol",
      source: "base",
      "source-layer": "transportation_name",
      minzoom: 15,
      layout: {
        "symbol-placement": "line",
        "text-field": placeName,
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
      },
      paint: {
        "text-color": "#8a8468",
        "text-halo-color": "#f7f3e7",
        "text-halo-width": 1.5,
      },
    },
    {
      id: "places",
      type: "symbol",
      source: "base",
      "source-layer": "place",
      filter: [
        "in",
        ["get", "class"],
        ["literal", ["village", "hamlet", "suburb", "town"]],
      ],
      layout: {
        "text-field": placeName,
        "text-font": ["Noto Sans Regular"],
        "text-size": 13,
        "text-letter-spacing": 0.08,
        "text-transform": "uppercase",
      },
      paint: {
        "text-color": "#5b6b45",
        "text-halo-color": "#f7f3e7",
        "text-halo-width": 2,
      },
    },
  ],
} as StyleSpecification;

const PIN_SVG =
  '<span class="home-map-pin-pulse"></span><svg viewBox="0 0 32 42" width="38" height="50" aria-hidden="true"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1Z" fill="#2c421e" stroke="#f7f3e7" stroke-width="2"/><circle cx="16" cy="15.5" r="5.5" fill="#e3c27a"/></svg>';

/** `interactive` adds zoom controls and lets visitors move the map (contact page). */
export function HomeContactMap({ interactive = false }: { interactive?: boolean }) {
  const { t } = useLang();
  const containerRef = useRef<HTMLDivElement>(null);
  const creditsRef = useRef<HTMLDivElement>(null);
  // The map reads its control texts once, when it loads.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let map: MapLibreMap | undefined;
    let cancelled = false;
    const resizeObserver = new ResizeObserver(() => map?.resize());
    resizeObserver.observe(container);

    // Load the map library only when the section comes near the screen.
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        // The map styles load with the library. They do not block the first paint.
        const [maplibre] = await Promise.all([
          import("maplibre-gl"),
          import("./home-contact-map-styles"),
        ]);
        if (cancelled) return;
        maplibre.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");

        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        // The contact map is small on phones, so it zooms out to show the
        // villages around Cossourado.
        const contactZoom = window.matchMedia("(max-width: 770px)").matches ? 11.6 : 13;
        // Home: tilted 3D view close to the mill. Contact: flat, north-up view of the area.
        const finalView = interactive
          ? { center: LAGAR, zoom: contactZoom, pitch: 0, bearing: 0 }
          : {
              center: LAGAR,
              zoom: 15,
              pitch: 60,
              bearing: -24,
              padding: { top: 0, bottom: 20, left: 0, right: 0 },
            };

        const created = new maplibre.Map({
          container,
          style,
          interactive,
          // One finger or a plain scroll moves the page; two fingers or Ctrl/⌘ + scroll move the map.
          cooperativeGestures: interactive,
          locale: {
            "NavigationControl.ZoomIn": tRef.current("Aproximar", "Zoom in"),
            "NavigationControl.ZoomOut": tRef.current("Afastar", "Zoom out"),
            "NavigationControl.ResetBearing": tRef.current("Repor orientação", "Reset bearing"),
            "CooperativeGesturesHandler.WindowsHelpText": tRef.current(
              "Use Ctrl + scroll para aproximar o mapa",
              "Use Ctrl + scroll to zoom the map",
            ),
            "CooperativeGesturesHandler.MacHelpText": tRef.current(
              "Use ⌘ + scroll para aproximar o mapa",
              "Use ⌘ + scroll to zoom the map",
            ),
            "CooperativeGesturesHandler.MobileHelpText": tRef.current(
              "Use dois dedos para mover o mapa",
              "Use two fingers to move the map",
            ),
          },
          attributionControl: false,
          ...(reduceMotion
            ? finalView
            : { center: LAGAR, zoom: interactive ? contactZoom - 0.8 : 13.2, pitch: interactive ? 0 : 15, bearing: 0 }),
        });
        map = created;
        // Map data credits stay available behind a small "i" button.
        const attribution = new maplibre.AttributionControl({ compact: true });
        created.addControl(attribution, "top-right");
        if (interactive) {
          created.addControl(
            new maplibre.NavigationControl({ visualizePitch: true }),
            "bottom-right",
          );
        }
        const credits = container.querySelector(".maplibregl-ctrl-attrib");
        if (credits && creditsRef.current) creditsRef.current.append(credits);
        created.once("load", () => {
          creditsRef.current
            ?.querySelector(".maplibregl-ctrl-attrib")
            ?.classList.remove("maplibregl-compact-show");
        });

        const pin = document.createElement("div");
        pin.className = "home-map-pin";
        pin.innerHTML = PIN_SVG;
        new maplibre.Marker({ element: pin, anchor: "bottom" })
          .setLngLat(LAGAR)
          .addTo(created);

        if (!reduceMotion) {
          created.once("load", () => {
            created.easeTo({ ...finalView, duration: 3200, essential: true });
          });
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(container);

    return () => {
      cancelled = true;
      observer.disconnect();
      resizeObserver.disconnect();
      map?.remove();
    };
  }, [interactive]);

  return (
    <div className="home-map">
      <div
        ref={containerRef}
        className="home-map-canvas"
        {...(interactive
          ? { role: "region", "aria-label": t("Mapa do Lagar de Azeite de Cossourado", "Map of Lagar de Azeite de Cossourado") }
          : { "aria-hidden": true })}
      />
      {!interactive && (
        <DirectionsTrigger className="home-map-link">
          <span className="sr-only">
            <T pt="Como chegar ao Lagar de Azeite de Cossourado" en="Get directions to Lagar de Azeite de Cossourado" />
          </span>
        </DirectionsTrigger>
      )}
      <div ref={creditsRef} className="home-map-credits" />
    </div>
  );
}
