import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CartButton } from "./cart-button";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { MobileMenu } from "./mobile-menu";

export function SiteHeader() {
  const t = useTranslations("navigation");

  return (
    <>
      <a
        href="#main"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-control bg-forest px-5 py-3 font-semibold text-paper focus:translate-y-0"
      >
        {t("skipToContent")}
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:min-h-20 lg:px-8">
          <Link
            href="/"
            aria-label={t("home")}
            className="mr-auto rounded-control py-2"
          >
            <Logo on="light" className="h-11 lg:h-14" />
          </Link>
          <MainNav layout="row" className="max-lg:hidden" />
          <LanguageSwitch className="max-lg:hidden" />
          <CartButton />
          <MobileMenu className="-mr-2 lg:hidden" />
        </div>
      </header>
    </>
  );
}
