"use client";

// Client navigation for palette results. A `#heading` target is scrolled to and
// flashed with --focus-bg for 1.2s once it renders (learning-ux.md §2).

import type { useRouter } from "next/navigation";

type Router = ReturnType<typeof useRouter>;

export function flashElement(el: HTMLElement): void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--focus-bg").trim() || "#fefbe9";
  if (reduce) {
    const before = el.style.backgroundColor;
    el.style.backgroundColor = bg;
    window.setTimeout(() => { el.style.backgroundColor = before; }, 1200);
    return;
  }
  el.animate(
    [{ backgroundColor: bg, boxShadow: `0 0 0 6px ${bg}` }, { backgroundColor: bg, boxShadow: `0 0 0 6px ${bg}`, offset: 0.6 }, { backgroundColor: "transparent", boxShadow: "0 0 0 6px transparent" }],
    { duration: 1200, easing: "ease-out" },
  );
}

/** Wait (up to ~3s) for an element id to appear after a route change, then flash it. */
export function flashWhenReady(id: string): void {
  const started = performance.now();
  const tick = () => {
    const el = document.getElementById(id);
    if (el) { flashElement(el); return; }
    if (performance.now() - started < 3000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function goTo(router: Router, href: string): void {
  const url = new URL(href, window.location.href);
  const hash = url.hash ? decodeURIComponent(url.hash.slice(1)) : "";
  const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
  if (hash) {
    if (samePage) {
      window.history.pushState(null, "", url.pathname + url.search + url.hash);
    } else {
      router.push(href, { scroll: false });
    }
    flashWhenReady(hash);
    return;
  }
  router.push(href);
}
