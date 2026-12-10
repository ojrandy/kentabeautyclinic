"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

const EVERY = 60_000;

/**
 * Reloads the order's data every minute while the page is visible, and when
 * the visitor comes back to it, so a confirmed payment or a new fee appears
 * without a manual refresh. Visitors have no live connection to the database.
 */
export function OrderRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(refresh, EVERY);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
