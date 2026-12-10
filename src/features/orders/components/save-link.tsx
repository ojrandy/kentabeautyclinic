"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";

const noSubscribe = () => () => {};

/** Copy the order's link, or share it where the phone offers sharing. */
export function SaveLink({ title }: { title: string }) {
  const t = useTranslations("order");
  // Read in the browser only: the server does not know the address or sharing.
  const url = useSyncExternalStore(
    noSubscribe,
    () => window.location.href,
    () => "",
  );
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  if (!url) return null;

  return (
    <div className="flex flex-wrap gap-3">
      <CopyButton value={url} what={t("copyLink")}>
        {t("copyLink")}
      </CopyButton>
      {canShare && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void navigator.share({ title, url }).catch(() => {})}
        >
          <Share2 aria-hidden className="size-4" />
          {t("share")}
        </Button>
      )}
    </div>
  );
}
