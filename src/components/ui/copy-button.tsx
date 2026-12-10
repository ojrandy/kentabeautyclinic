"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "./button";

/**
 * Copies a value and says so for two seconds. `what` names the value for
 * screen readers, such as "the number".
 */
export function CopyButton({
  value,
  what,
  children,
  className,
}: {
  value: string;
  what: string;
  /** Visible text. Defaults to the icon and "Copied" after copying. */
  children?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("ui");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Older browsers and some in-app browsers block the clipboard API.
      const field = document.createElement("textarea");
      field.value = value;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={copy}
      aria-label={copied ? t("copied") : t("copy", { what })}
      className={className}
    >
      {copied ? (
        <Check aria-hidden className="size-4" />
      ) : (
        <Copy aria-hidden className="size-4" />
      )}
      <span aria-live="polite">{copied ? t("copied") : children}</span>
    </Button>
  );
}
