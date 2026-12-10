import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import type { CatalogueImage } from "@/types/catalogue";
import type { Locale } from "@/i18n/routing";
import type { CartSource } from "@/lib/cart/arrival";

/**
 * A product photo at the catalogue's 4:5 shape, or a plain marked space when
 * the clinic has not sent one: packaging is never invented.
 */
export function ProductPhoto({
  image,
  locale,
  sizes,
  priority = false,
  decorative = false,
  cartSource,
  className,
}: {
  image: CatalogueImage | undefined;
  locale: Locale;
  sizes: string;
  priority?: boolean;
  /** The card's text already names the product. */
  decorative?: boolean;
  /**
   * Marks the photo an add sends into the cart: the page's main photo, or a
   * card's. A space with no photo is never sent.
   */
  cartSource?: CartSource;
  className?: string;
}) {
  const t = useTranslations("product");
  return (
    <div
      data-cart-photo={image ? cartSource : undefined}
      className={cn(
        "relative aspect-[4/5] overflow-hidden rounded-panel bg-mint",
        className,
      )}
    >
      {image ? (
        <Image
          src={image.url}
          alt={decorative ? "" : image.alt[locale]}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-4 text-center">
          <Image
            src="/images/logo/symbol.svg"
            alt=""
            width={48}
            height={49}
            className="opacity-60"
          />
          <p className="text-sm text-muted">{t("noPhoto")}</p>
        </div>
      )}
    </div>
  );
}
