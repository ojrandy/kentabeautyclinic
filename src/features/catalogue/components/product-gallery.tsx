import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import type { CatalogueImage } from "@/types/catalogue";
import { ProductPhoto } from "./product-photo";

const SIZES = "(min-width: 1024px) 560px, 100vw";

/**
 * The product's photos. One stands alone; several swipe sideways on phones
 * and stack on wide screens. CSS only, so it needs no JavaScript.
 */
export function ProductGallery({
  images,
  locale,
}: {
  images: CatalogueImage[];
  locale: Locale;
}) {
  const t = useTranslations("product");
  if (images.length <= 1) {
    return (
      <ProductPhoto
        image={images[0]}
        locale={locale}
        sizes={SIZES}
        priority
        cartSource="page"
      />
    );
  }
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:grid lg:overflow-visible">
      {images.map((image, index) => (
        <li
          key={image.url}
          aria-label={t("photo", { index: index + 1, count: images.length })}
          className="w-[85%] shrink-0 snap-center lg:w-auto"
        >
          <ProductPhoto
            image={image}
            locale={locale}
            sizes={SIZES}
            priority={index === 0}
            cartSource={index === 0 ? "page" : undefined}
          />
        </li>
      ))}
    </ul>
  );
}
