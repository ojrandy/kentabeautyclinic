import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { Logo } from "@/components/layout/logo";
import { Link } from "@/i18n/navigation";
import type { StaffMember } from "../types";
import { AccountMenu } from "./account-menu";
import { AdminMobileMenu } from "./admin-mobile-menu";
import { AdminNav } from "./admin-nav";

/** Sidebar from 1024 px; a top bar with a menu sheet below that. */
export function AdminShell({
  member,
  children,
}: {
  member: StaffMember;
  children: ReactNode;
}) {
  const t = useTranslations("admin");

  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-control bg-lime px-5 py-3 font-semibold text-ink focus:translate-y-0"
      >
        {t("skip")}
      </a>

      <aside
        data-surface="dark"
        className="sticky top-0 hidden h-dvh flex-col gap-8 overflow-y-auto bg-forest px-4 py-6 text-paper lg:flex"
      >
        <Link
          href="/admin"
          aria-label={t("nav.overview")}
          className="w-fit rounded-control px-2 py-1"
        >
          <Logo on="dark" className="h-11" />
        </Link>
        <div className="flex-1">
          <AdminNav role={member.role} surface="dark" />
        </div>
        <div className="grid gap-4">
          <LanguageSwitch className="ml-2" />
          <AccountMenu member={member} surface="dark" />
        </div>
      </aside>

      <AdminMobileMenu
        member={member}
        home={
          <Link
            href="/admin"
            aria-label={t("nav.overview")}
            className="block rounded-control py-1"
          >
            <Logo on="dark" className="h-10" />
          </Link>
        }
      />

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl px-4 py-6 outline-none sm:px-6 lg:px-10 lg:py-10"
      >
        {children}
      </main>
    </div>
  );
}
