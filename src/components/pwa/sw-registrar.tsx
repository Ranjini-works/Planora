"use client";

import { useEffect } from "react";

/** Registers the service worker (app-shell caching + web push). Does not ask for any permission. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production" && !window.location.search.includes("sw=1")) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Non-fatal: the app works without the service worker.
    });
  }, []);
  return null;
}
