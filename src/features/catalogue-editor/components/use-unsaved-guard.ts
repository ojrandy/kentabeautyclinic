"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

/**
 * Asks before leaving with unsaved changes: closing or reloading the tab
 * (the browser's own question) and following a link inside the site (ours).
 */
export function useUnsavedGuard(dirty: boolean) {
  const t = useTranslations("admin.catalogue.editor");
  useEffect(() => {
    if (!dirty) return;
    const message = t("leave");

    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const link = (event.target as Element | null)?.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target === "_blank" || link.origin !== window.location.origin)
        return;
      if (link.pathname === window.location.pathname) return;
      if (!window.confirm(message)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    // Capture, so this runs before the router turns the click into a navigation.
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty, t]);
}
