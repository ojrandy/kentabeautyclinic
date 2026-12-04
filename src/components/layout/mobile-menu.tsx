"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { LanguageSwitch } from "./language-switch";
import { MainNav } from "./main-nav";

export function MobileMenu({ className }: { className?: string }) {
  const t = useTranslations("navigation");
  const [open, setOpen] = useState(false);

  return (
    <div className={className}>
      <IconButton
        label={t("openMenu")}
        icon={<Menu aria-hidden className="size-6" />}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={t("menu")}>
        <MainNav layout="column" onNavigate={() => setOpen(false)} />
        <LanguageSwitch className="mt-8" />
      </Sheet>
    </div>
  );
}
