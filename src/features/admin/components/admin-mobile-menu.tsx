"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { IconButton } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { StaffMember } from "../types";
import { AccountMenu } from "./account-menu";
import { AdminNav } from "./admin-nav";

/**
 * The phone top bar and its menu. The sheet is a sibling of the forest bar,
 * not inside it, so the bar's dark-surface styles do not reach the sheet.
 */
export function AdminMobileMenu({
  member,
  home,
}: {
  member: StaffMember;
  /** The logo link, rendered on the server. */
  home: ReactNode;
}) {
  const t = useTranslations("admin.menu");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <header
        data-surface="dark"
        className="sticky top-0 z-30 flex min-h-16 items-center gap-3 bg-forest px-4 text-paper lg:hidden"
      >
        <div className="mr-auto">{home}</div>
        <IconButton
          label={t("open")}
          icon={<Menu aria-hidden className="size-6" />}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="-mr-2"
        />
      </header>
      <Sheet open={open} onClose={close} title={t("title")}>
        <div className="grid gap-8 pb-[env(safe-area-inset-bottom)]">
          <AdminNav role={member.role} surface="light" onNavigate={close} />
          <LanguageSwitch />
          <div className="border-t border-line pt-4">
            <AccountMenu member={member} surface="light" onNavigate={close} />
          </div>
        </div>
      </Sheet>
    </>
  );
}
