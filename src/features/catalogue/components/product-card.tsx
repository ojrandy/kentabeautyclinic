import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import type { CartItem } from "@/types/cart";
import type { CatalogueProduct } from "@/types/catalogue";
import { isAvailable, lowestPrice } from "../shop";
import { ProductPhoto } from "./product-photo";
import { QuickAdd } from "./quick-add";

const GRID_SIZES = "(min-width: 1280px) 280px, (min-width: 768px) 30vw, 50vw";

/**
 * A product in the shop grid. The whole card is one link; a product with one
 * size that can be bought today also has a quick add over its photo.
 */
export function ProductCard({
  product,
  locale,
  priority = false,
  headingLevel = 2,
}: {
  product: CatalogueProduct;
  locale: Locale;
  priority?: boolean;
  /** 3 when the grid sits under its own h2. */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const t = useTranslations("product");
  const price = lowestPrice(product);
  const pricedSizes = product.variants.filter((v) => v.priceXaf !== null);
  const available = isAvailable(product);
  const onlySize = product.variants.length === 1 ? product.variants[0] : null;
  const quickItem: CartItem | null =
    onlySize && onlySize.priceXaf !== null && onlySize.inStock
      ? {
          kind: "variant",
          variantId: onlySize.id,
          slug: product.slug,
          name: product.name[locale],
          size: onlySize.size[locale],
          priceXaf: onlySize.priceXaf,
        }
      : null;

  return (
    <li
      data-product={product.slug}
      className="group relative grid grid-rows-[auto_1fr]"
    >
      <ProductPhoto
        image={product.images[0]}
        locale={locale}
        sizes={GRID_SIZES}
        priority={priority}
        decorative
        cartSource="card"
        className="col-start-1 row-start-1 shadow-soft transition-transform duration-base ease-enter group-hover:-translate-y-0.5 motion-reduce:transition-none"
      />
      <div className="row-start-2 mt-3 grid content-start gap-1">
        <Heading className="font-semibold text-ink">
          <Link
            href={`/shop/${product.slug}`}
            className="group-hover:text-leaf-deep after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
          >
            {product.name[locale]}
          </Link>
        </Heading>
        {onlySize && (
          <p className="text-sm text-muted">{onlySize.size[locale]}</p>
        )}
        <p className="font-semibold tabular-nums">
          {price === null ? (
            <span className="text-muted">{t("unpriced")}</span>
          ) : pricedSizes.length > 1 ? (
            t("from", { price: formatXaf(price, locale) })
          ) : (
            formatXaf(price, locale)
          )}
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {!available && price !== null && (
            <Badge tone="warning">{t("backSoon")}</Badge>
          )}
          {product.adultsOnly && <Badge>{t("adultsOnly")}</Badge>}
        </div>
      </div>
      {quickItem && (
        <QuickAdd
          item={quickItem}
          label={product.name[locale]}
          className="col-start-1 row-start-1 m-2 self-end justify-self-end transition-transform duration-base ease-enter group-hover:-translate-y-0.5 motion-reduce:transition-none sm:m-3"
        />
      )}
    </li>
  );
}
