import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { ServiceArt } from "@/components/services/service-art";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import type { Locale } from "@/i18n/routing";
import type { Service } from "@/types/services";
import { categoryPath, servicesByCategory } from "../categories";
import { ServiceList } from "./service-list";

/**
 * One card per category with a published service, each leading to its page.
 * Cards in a row share its height, with their links on one line.
 */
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
    <ul
      className={cn(
        "grid gap-4 md:gap-6",
        // Three stay on one row, so none is left alone on the next.
        groups.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2",
      )}
      data-service-categories
    >
      {groups.map(({ category, items }) => (
        <li
          key={category}
          className="group relative flex flex-col overflow-hidden rounded-panel border border-line bg-white shadow-soft transition-shadow duration-base hover:shadow-raised motion-reduce:transition-none"
          data-service-category-card={category}
        >
          <ServiceArt
            photo={category}
            sizes="(min-width: 640px) 40rem, 92vw"
            className="aspect-[3/2] rounded-none"
          />
          <div className="flex flex-1 flex-col gap-3 p-5 lg:p-6">
            <h3 className="font-display text-2xl font-semibold text-forest">
              <Link
                href={categoryPath(category)}
                className="after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
              >
                {t(`categories.${category}`)}
              </Link>
            </h3>
            <p className="text-pretty">
              {t(`page.categories.${category}.card`)}
            </p>
            <p className="text-sm text-muted">
              {items.map((item) => item.name[locale]).join(" · ")}
            </p>
            <p
              aria-hidden
              className="mt-auto flex items-center gap-1 pt-1 text-sm font-semibold whitespace-nowrap text-leaf group-hover:underline lg:text-base"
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
