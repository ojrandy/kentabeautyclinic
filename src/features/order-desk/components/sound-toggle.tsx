"use client";

import { Bell, BellOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils/cn";
import { setSoundEnabled, soundEnabled, subscribeSound } from "../sound";

export function SoundToggle() {
  const t = useTranslations("admin.orders.live");
  // Off on the server, which cannot know this browser's choice.
  const on = useSyncExternalStore(subscribeSound, soundEnabled, () => false);

  return (
    <button
      type="button"
      aria-pressed={on}
      title={t("sound")}
      onClick={() => {
        setSoundEnabled(!on);
      }}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-control border px-3 text-sm font-semibold",
        on
          ? "border-forest bg-forest text-paper"
          : "border-edge bg-white text-ink hover:border-leaf hover:bg-mint",
      )}
    >
      {on ? (
        <Bell aria-hidden className="size-4" />
      ) : (
        <BellOff aria-hidden className="size-4" />
      )}
      <span className="sr-only">{t("sound")}: </span>
      {on ? t("soundOn") : t("soundOff")}
    </button>
  );
}
