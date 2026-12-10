import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import { formatXaf } from "@/lib/utils/money";
import type { Catalogue, CatalogueSet } from "@/types/catalogue";
import { SETS_FILTER, setPhotos } from "../shop";
import { Breadcrumb } from "./breadcrumb";
import { BuyRow } from "./product-purchase";
import { ProductPhoto } from "./product-photo";
import { SetMosaic } from "./set-card";
import { PAGE_CLASS } from "./page-class";

/** A set's page: what is inside, its price and one button to add it. */
export function SetView({
  catalogue,
  set,
  locale,
}: {
  catalogue: Catalogue;
  set: CatalogueSet;
  locale: Locale;
}) {
  const t = useTranslations("shop");
  const product = useTranslations("product");
  const name = set.name[locale];
  const items = set.items.map((item) => ({
    ...item,
    product: catalogue.products.find((p) => p.slug === item.productSlug),
  }));
  const forAdults = items.filter((item) => item.product?.adultsOnly);
  const list = new Intl.ListFormat(locale, { type: "conjunction" });

  return (
    <div className={cn(PAGE_CLASS, "grid grid-cols-1 gap-4 py-6 lg:py-10")}>
      <Breadcrumb
        crumbs={[
          { label: t("title"), href: "/shop" },
          {
            label: t("sets"),
            href: { pathname: "/shop", query: { category: SETS_FILTER } },
          },
          { label: name },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-12">
        <SetMosaic
          photos={setPhotos(catalogue, set)}
          sizes="(min-width: 1024px) 280px, 50vw"
          cartSource="page"
        />
        <div className="grid gap-6">
          <header className="grid gap-2">
            <p className="text-sm font-semibold text-leaf-deep">{t("set")}</p>
            <h1 className="font-display text-3xl leading-tight font-semibold text-balance text-forest md:text-4xl">
              {name}
            </h1>
          </header>
          {set.description && (
            <p className="max-w-prose text-lg">{set.description[locale]}</p>
          )}
          <p className="text-muted">{t("setIntro")}</p>
          <p className="text-3xl font-semibold text-forest tabular-nums">
            <span className="sr-only">{product("price")}: </span>
            {formatXaf(set.priceXaf, locale)}
          </p>
          <BuyRow
            addLabel={t("addSet")}
            unavailable={
              set.inStock
                ? undefined
                : {
                    title: product("backSoon"),
                    text: t("setUnavailable"),
                    whatsapp: product("whatsappMessage", {
                      name,
                      size: t("set"),
                    }),
                  }
            }
            item={{
              kind: "set",
              setId: set.id,
              slug: set.slug,
              name,
              priceXaf: set.priceXaf,
            }}
          />

          {forAdults.length > 0 && (
            <p
              data-adults-only
              className="flex gap-3 rounded-control bg-warning-soft p-4 font-semibold text-warning ring-1 ring-warning/30 ring-inset"
            >
              <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              {t("setAdultsOnly", {
                names: list.format(forAdults.map((item) => item.name[locale])),
              })}
            </p>
          )}

          <section aria-labelledby="set-contents" className="grid gap-3">
            <h2
              id="set-contents"
              className="border-t border-line pt-4 font-semibold text-forest"
            >
              {t("setContents")}
            </h2>
            <ul className="grid gap-3">
              {items.map((item) => (
                <li
                  key={item.productSlug}
                  className="relative flex items-center gap-4 rounded-control border border-line bg-white p-2 pr-4 hover:border-leaf"
                >
                  <ProductPhoto
                    image={item.product?.images[0]}
                    locale={locale}
                    sizes="64px"
                    decorative
                    className="w-16 shrink-0 rounded-[10px] [&_img]:w-6 [&_p]:hidden"
                  />
                  <div className="grid justify-items-start gap-0.5">
                    <Link
                      href={`/shop/${item.productSlug}`}
                      className="font-semibold after:absolute after:inset-0 after:rounded-control hover:text-leaf-deep focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
                    >
                      {item.quantity > 1 && `${item.quantity} × `}
                      {item.name[locale]}
                    </Link>
                    <span className="text-sm text-muted">
                      {item.size[locale]}
                    </span>
                    {item.product?.adultsOnly && (
                      <Badge className="mt-1">{product("adultsOnly")}</Badge>
                    )}
                    {!item.inStock && (
                      <span className="text-sm font-semibold text-warning">
                        {product("backSoon")}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
