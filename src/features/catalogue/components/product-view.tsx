import { useTranslations } from "next-intl";
import { ProductDetails } from "@/components/catalogue/product-details";
import { Badge } from "@/components/ui/badge";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import type { Catalogue, CatalogueProduct } from "@/types/catalogue";
import { relatedProducts } from "../shop";
import { Breadcrumb } from "./breadcrumb";
import { ProductCard } from "./product-card";
import { ProductGallery } from "./product-gallery";
import { ProductPurchase } from "./product-purchase";
import { PAGE_CLASS } from "./page-class";

/** A product's page: photos, sizes, price, details and others like it. */
export function ProductView({
  catalogue,
  product,
  locale,
}: {
  catalogue: Catalogue;
  product: CatalogueProduct;
  locale: Locale;
}) {
  const t = useTranslations("shop");
  const productText = useTranslations("product");
  const category = catalogue.categories.find(
    (item) => item.slug === product.category,
  );
  const related = relatedProducts(catalogue, product);
  const name = product.name[locale];

  return (
    <div className={cn(PAGE_CLASS, "grid grid-cols-1 gap-12 py-6 lg:py-10")}>
      <div className="grid gap-4">
        <Breadcrumb
          crumbs={[
            { label: t("title"), href: "/shop" },
            ...(category
              ? [
                  {
                    label: category.name[locale],
                    href: {
                      pathname: "/shop" as const,
                      query: { category: category.slug },
                    },
                  },
                ]
              : []),
            { label: name },
          ]}
        />
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-12">
          <ProductGallery images={product.images} locale={locale} />
          <div className="grid gap-6 lg:sticky lg:top-24">
            <header className="grid gap-2">
              {category && (
                <p className="text-sm font-semibold text-leaf-deep">
                  {category.name[locale]}
                </p>
              )}
              <h1 className="font-display text-3xl leading-tight font-semibold text-balance text-forest md:text-4xl">
                {name}
              </h1>
              {product.adultsOnly && (
                <Badge tone="warning">{productText("adultsOnly")}</Badge>
              )}
            </header>
            {product.description && (
              <p className="max-w-prose text-lg">
                {product.description[locale]}
              </p>
            )}
            <ProductPurchase
              slug={product.slug}
              name={name}
              variants={product.variants}
              locale={locale}
            />
            <ProductDetails
              headingLevel={2}
              content={{
                benefits: product.benefits?.[locale],
                usage: product.usage?.[locale],
                precautions: product.precautions?.[locale],
                ingredients: product.ingredients,
                adultsOnly: product.adultsOnly,
              }}
            />
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="grid gap-6">
          <h2
            id="related"
            className="font-display text-2xl font-semibold text-forest"
          >
            {t("related")}
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
            {related.map((other) => (
              <ProductCard
                key={other.id}
                product={other}
                locale={locale}
                headingLevel={3}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
