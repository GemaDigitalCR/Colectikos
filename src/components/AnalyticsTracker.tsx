"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";

const EXCLUDED_PATHS = ["/login", "/sign-up", "/sso-callback"];

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const { user, isLoaded } = useUser();
  const lastTrackedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || !isLoaded) return;

    // Ignorar navegadores automatizados / bots headless
    if (typeof navigator !== "undefined" && navigator.webdriver) return;

    // No trackear rutas internas de API o archivos estáticos
    if (pathname.startsWith("/api") || pathname.includes(".")) return;

    // Normalizar prefijo de idioma (/es o /en)
    const cleanPath = pathname.replace(/^\/(es|en)(\/|$)/, "/") || "/";

    // No trackear pantallas de autenticación ni panel de administración
    if (
      EXCLUDED_PATHS.some((p) => cleanPath === p || cleanPath.startsWith(`${p}/`)) ||
      cleanPath === "/admin" ||
      cleanPath.startsWith("/admin/")
    ) {
      return;
    }

    // Evitar tracking repetido de la misma ruta en renders sucesivos
    const trackKey = `${cleanPath}:${user?.id || "anon"}`;
    if (lastTrackedKeyRef.current === trackKey) return;
    lastTrackedKeyRef.current = trackKey;

    try {
      const payload = JSON.stringify({
        path: cleanPath,
        userId: user?.id || null,
        referrer: typeof document !== "undefined" ? document.referrer : "",
      });

      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/analytics/track", blob);
      } else {
        fetch("/api/analytics/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {}
  }, [pathname, isLoaded, user?.id]);

  return null;
}

