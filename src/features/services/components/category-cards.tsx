import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { ServiceArt } from "@/components/services/service-art";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { Service } from "@/types/services";
import { categoryPath, servicesByCategory } from "../categories";
import { ServiceList } from "./service-list";

/** One card per category with a published service, each leading to its page. */
export function CategoryCards({
  services,
  locale,
}: {
  services: Service[];
  locale: Locale;
}) {
  const t = useTranslations("services");
  const groups = servicesByCategory(services);
  // Nothing published yet: the menu's own "on its way" note and WhatsApp.
  if (groups.length === 0) return <ServiceList services={[]} />;
  return (
    <ul className="grid gap-4 sm:grid-cols-2" data-service-categories>
      {groups.map(({ category, items }) => (
        <li
          key={category}
          className="group relative grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-5 rounded-panel border border-line bg-white p-5 shadow-soft transition-shadow duration-base hover:shadow-raised motion-reduce:transition-none"
          data-service-category-card={category}
        >
          <ServiceArt category={category} className="shadow-none" />
          <div className="grid content-start gap-2">
            <h3 className="font-display text-xl font-semibold text-forest">
              <Link
                href={categoryPath(category)}
                className="after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
              >
                {t(`categories.${category}`)}
              </Link>
            </h3>
            <p className="text-sm text-muted">
              {t("page.count", { count: items.length })}
            </p>
            <p className="text-sm">
              {items.map((item) => item.name[locale]).join(" · ")}
            </p>
            <p
              aria-hidden
              className="flex items-center gap-1 text-sm font-semibold text-leaf group-hover:underline"
            >
              {t("page.see", { category: t(`categories.${category}`) })}
              <ArrowRight className="size-4" />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
