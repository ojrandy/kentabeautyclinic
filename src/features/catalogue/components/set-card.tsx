import Image from "next/image";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { CartSource } from "@/lib/cart/arrival";
import { formatXaf } from "@/lib/utils/money";
import type { CatalogueImage, CatalogueSet } from "@/types/catalogue";
import { QuickAdd } from "./quick-add";

/**
 * Photos of a set's products, up to four. A set has no packaging of its own,
 * so it shows only the real photos of what is inside.
 */
export function SetMosaic({
  photos,
  sizes,
  cartSource,
}: {
  photos: CatalogueImage[];
  sizes: string;
  /** On the set's page: the first photo is the one an add sends into the cart, as the cart line shows it. */
  cartSource?: CartSource;
}) {
  const shown = photos.slice(0, 4);
  return (
    <div
      aria-hidden
      className="grid aspect-[4/5] grid-cols-2 gap-1 overflow-hidden rounded-panel bg-mint p-1"
    >
      {shown.map((photo) => (
        <div
          key={photo.url}
          data-cart-photo={photo === shown[0] ? cartSource : undefined}
          className={
            shown.length === 1
              ? "relative col-span-2 row-span-2"
              : shown.length === 3 && photo === shown[0]
                ? "relative row-span-2"
                : "relative"
          }
        >
          <Image
            src={photo.url}
            alt=""
            fill
            sizes={sizes}
            className="rounded-[16px] object-cover"
          />
        </div>
      ))}
      {shown.length === 0 && (
        <div className="col-span-2 row-span-2 grid place-items-center">
          <Image
            src="/images/logo/symbol.svg"
            alt=""
            width={48}
            height={49}
            className="opacity-60"
          />
        </div>
      )}
    </div>
  );
}

export function SetCard({
  set,
  photos,
  locale,
  headingLevel = 2,
}: {
  set: CatalogueSet;
  photos: CatalogueImage[];
  locale: Locale;
  /** 3 when the grid sits under its own h2, as on the home page. */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const t = useTranslations("shop");
  const product = useTranslations("product");
  const count = set.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <li
      data-set={set.slug}
      className="group relative grid grid-rows-[auto_1fr]"
    >
      <div className="col-start-1 row-start-1 shadow-soft transition-transform duration-base ease-enter group-hover:-translate-y-0.5 motion-reduce:transition-none">
        <SetMosaic
          photos={photos}
          sizes="(min-width: 1280px) 140px, (min-width: 768px) 15vw, 25vw"
          cartSource="card"
        />
      </div>
      <div className="row-start-2 mt-3 grid content-start gap-1">
        <p className="text-sm font-semibold text-leaf-deep">{t("set")}</p>
        <Heading className="font-semibold text-ink">
          <Link
            href={`/shop/sets/${set.slug}`}
            className="group-hover:text-leaf-deep after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
          >
            {set.name[locale]}
          </Link>
        </Heading>
        <p className="text-sm text-muted">{t("products", { count })}</p>
        <p className="font-semibold tabular-nums">
          {formatXaf(set.priceXaf, locale)}
        </p>
        {!set.inStock && (
          <Badge tone="warning" className="mt-1">
            {product("backSoon")}
          </Badge>
        )}
      </div>
      {set.inStock && (
        <QuickAdd
          item={{
            kind: "set",
            setId: set.id,
            slug: set.slug,
            name: set.name[locale],
            priceXaf: set.priceXaf,
          }}
          label={set.name[locale]}
          className="col-start-1 row-start-1 m-2 self-end justify-self-end transition-transform duration-base ease-enter group-hover:-translate-y-0.5 motion-reduce:transition-none sm:m-3"
        />
      )}
    </li>
  );
}
