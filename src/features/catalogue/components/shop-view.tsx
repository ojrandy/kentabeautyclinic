import { SearchX, PackageOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { SHOWROOM_PATH } from "@/config/site";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import type { Catalogue } from "@/types/catalogue";
import {
  filterCounts,
  SETS_FILTER,
  setPhotos,
  shopProducts,
  shopQuery,
  shopSets,
  type ShopParams,
} from "../shop";
import { PAGE_CLASS } from "./page-class";
import { ProductCard } from "./product-card";
import { SetCard } from "./set-card";
import { ShopFilters } from "./shop-filters";

/** Category links. Each keeps the search and sort. */
function CategoryNav({
  catalogue,
  params,
  locale,
}: {
  catalogue: Catalogue;
  params: ShopParams;
  locale: Locale;
}) {
  const t = useTranslations("shop");
  const counts = filterCounts(catalogue);
  const filters = [
    { slug: undefined, label: t("all"), count: catalogue.products.length },
    ...catalogue.categories.map((category) => ({
      slug: category.slug,
      label: category.name[locale],
      count: counts.get(category.slug) ?? 0,
    })),
    {
      slug: SETS_FILTER,
      label: t("sets"),
      count: counts.get(SETS_FILTER) ?? 0,
    },
  ];
  return (
    <nav aria-label={t("filtersLabel")} className="-mx-4 sm:mx-0">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-2 sm:flex-wrap sm:overflow-visible sm:px-0">
        {filters.map((filter) => {
          const current = filter.slug === params.category;
          return (
            <li key={filter.slug ?? "all"} className="shrink-0">
              <Link
                href={{
                  pathname: "/shop",
                  query: shopQuery({ ...params, category: filter.slug }),
                }}
                scroll={false}
                aria-current={current ? "page" : undefined}
                data-filter={filter.slug ?? "all"}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold whitespace-nowrap",
                  current
                    ? "border-forest bg-forest text-paper"
                    : "border-edge bg-white text-ink hover:border-leaf hover:bg-mint hover:text-leaf-deep",
                )}
              >
                {filter.label}
                <span
                  className={cn(
                    "text-sm tabular-nums",
                    current ? "text-fog" : "text-muted",
                  )}
                >
                  {filter.count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The shop: categories, search, sort and the grid. */
export function ShopView({
  catalogue,
  params,
  locale,
}: {
  catalogue: Catalogue;
  params: ShopParams;
  locale: Locale;
}) {
  const t = useTranslations("shop");
  const showingSets = params.category === SETS_FILTER;
  const products = showingSets ? [] : shopProducts(catalogue, params, locale);
  const sets = showingSets ? shopSets(catalogue, params, locale) : [];
  const count = showingSets ? sets.length : products.length;
  const results = showingSets
    ? t("setCount", { count })
    : t("products", { count });

  return (
    <div className={cn(PAGE_CLASS, "grid grid-cols-1 gap-6 py-8 lg:py-12")}>
      <header className="grid gap-2">
        <h1 className="font-display text-3xl font-semibold text-forest md:text-5xl">
          {t("title")}
        </h1>
        <p className="max-w-prose text-muted">{t("intro")}</p>
        <Link
          href={SHOWROOM_PATH}
          className="w-fit font-semibold text-leaf underline-offset-4 hover:underline"
        >
          {t("showroom")}
        </Link>
      </header>

      <CategoryNav catalogue={catalogue} params={params} locale={locale} />
      <ShopFilters params={params} />

      <p
        aria-live="polite"
        aria-atomic
        data-results
        className="text-sm font-semibold text-muted"
      >
        {params.query
          ? t("matching", { results, query: params.query })
          : results}
      </p>

      {count === 0 ? (
        params.query ? (
          <EmptyState
            icon={<SearchX />}
            title={t("emptyTitle", { query: params.query })}
            description={t("emptyText")}
            action={
              <Link
                href={{
                  pathname: "/shop",
                  query: shopQuery({ ...params, query: "" }),
                }}
                className={buttonVariants({ variant: "secondary" })}
              >
                {t("clearSearch")}
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={<PackageOpen />}
            title={t("emptyCategoryTitle")}
            description={t("emptyCategoryText")}
            action={
              <Link href="/shop" className={buttonVariants()}>
                {t("seeEverything")}
              </Link>
            }
          />
        )
      ) : (
        <ul
          data-shop-grid
          className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4"
        >
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              locale={locale}
              priority={index < 2}
            />
          ))}
          {sets.map((set) => (
            <SetCard
              key={set.id}
              set={set}
              photos={setPhotos(catalogue, set)}
              locale={locale}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
