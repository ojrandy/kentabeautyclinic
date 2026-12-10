import Image from "next/image";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatXaf } from "@/lib/utils/money";
import type { CatalogueImage, CatalogueSet } from "@/types/catalogue";

/**
 * Photos of a set's products, up to four. A set has no packaging of its own,
 * so it shows only the real photos of what is inside.
 */
export function SetMosaic({
  photos,
  sizes,
}: {
  photos: CatalogueImage[];
  sizes: string;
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
}: {
  set: CatalogueSet;
  photos: CatalogueImage[];
  locale: Locale;
}) {
  const t = useTranslations("shop");
  const product = useTranslations("product");
  const count = set.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <li data-set={set.slug} className="group relative flex flex-col">
      <div className="shadow-soft transition-transform duration-base ease-enter group-hover:-translate-y-0.5 motion-reduce:transition-none">
        <SetMosaic
          photos={photos}
          sizes="(min-width: 1280px) 140px, (min-width: 768px) 15vw, 25vw"
        />
      </div>
      <div className="mt-3 grid flex-1 content-start gap-1">
        <p className="text-sm font-semibold text-leaf-deep">{t("set")}</p>
        <h2 className="font-semibold text-ink">
          <Link
            href={`/shop/sets/${set.slug}`}
            className="group-hover:text-leaf-deep after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
          >
            {set.name[locale]}
          </Link>
        </h2>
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
    </li>
  );
}
