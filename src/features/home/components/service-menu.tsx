import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "./section-heading";

/**
 * The service menu, the same list as /services (passed in by the route, from
 * the services feature), each booked on WhatsApp.
 */
export function ServiceMenu({ menu }: { menu: ReactNode }) {
  const t = useTranslations("home.menu");
  return (
    <section aria-labelledby="menu-title" className="bg-mint">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:px-8">
        <div className="grid content-start gap-6 self-start lg:sticky lg:top-32">
          <SectionHeading
            id="menu-title"
            eyebrow={t("eyebrow")}
            title={t("title")}
          >
            <p>{t("intro")}</p>
          </SectionHeading>
          <Link
            href="/services"
            className="flex w-fit items-center gap-2 rounded-control py-2 font-semibold text-leaf-deep hover:underline"
          >
            {t("all")}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
        <div data-reveal>{menu}</div>
      </div>
    </section>
  );
}
