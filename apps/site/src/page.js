// The typefaces and styles every page of the site shares.
import "@fontsource-variable/inter";
import "@fontsource-variable/literata/opsz.css";
import "@fontsource-variable/literata/opsz-italic.css";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import "./site.css";

/** Whether the reader has asked their system for less motion. */
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// A mouse wheel glides instead of stepping. Touch stays the phone's own, and links to a part of
// the page keep the browser's own smooth jump, which also moves the keyboard's place there.
if (!still) new Lenis({ autoRaf: true, allowNestedScroll: true, stopInertiaOnNavigate: true });

// Vercel counts visits to the website's own pages, as privacy.html says: never the app, and never
// Sinai at /read, which this file is not part of. The address is Vercel's, so only there.
if (import.meta.env.PROD && location.hostname === "www.sinaibible.com") {
  const count = document.createElement("script");
  count.src = "/_vercel/insights/script.js";
  count.defer = true;
  document.head.append(count);
}
