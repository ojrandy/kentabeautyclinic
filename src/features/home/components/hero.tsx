import { MessageCircle, ShoppingBag } from "lucide-react";
import { getImageProps } from "next/image";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { HeroLive } from "./hero-live";
import { HeroSpots } from "./hero-spots";

const STILL = "/images/home/hero";

/**
 * The page's first screen: the hero still, which the live scene brings to
 * life, its products as links, and the headline. On landscape screens the image fills the section and keeps its
 * right edge, so the text sits on its calm side and a narrower screen crops
 * only that side. On portrait screens there is not room for both, so the text
 * comes first and the image follows, cropped to the hero (HOME.md, "Framing").
 */
export function Hero({
  bookUrl,
  showroomHref,
  products,
}: {
  bookUrl: string;
  showroomHref: string;
  /** The products in the picture that are on sale. */
  products: { slug: string; name: string }[];
}) {
  const t = useTranslations("home.hero");
  const common = {
    alt: t("imageAlt"),
    sizes: "100vw",
    loading: "eager" as const,
    fetchPriority: "high" as const,
  };
  const {
    props: { srcSet: landscape },
  } = getImageProps({
    ...common,
    src: `${STILL}/landscape.webp`,
    width: 1920,
    height: 1080,
  });
  const {
    props: { srcSet: portrait, ...image },
  } = getImageProps({
    ...common,
    src: `${STILL}/portrait.webp`,
    width: 1080,
    height: 1920,
  });

  return (
    <section
      aria-labelledby="home-title"
      className="relative isolate flex overflow-hidden bg-studio portrait:flex-col landscape:min-h-[calc(100svh-5rem)]"
      data-hero
    >
      <div
        className="-z-10 block portrait:relative portrait:order-last portrait:-mt-24 portrait:aspect-square sm:portrait:-mt-32 landscape:absolute landscape:inset-0"
        data-hero-box
      >
        <picture className="absolute inset-0">
          <source media="(orientation: portrait)" srcSet={portrait} />
          <source media="(orientation: landscape)" srcSet={landscape} />
          <img
            {...image}
            alt={image.alt}
            className="absolute inset-0 size-full object-cover portrait:object-bottom landscape:object-right"
            data-hero-still
          />
        </picture>
        <HeroLive />
        <HeroSpots products={products} />
      </div>
      <div className="pointer-events-none mx-auto flex w-full max-w-7xl px-4 pt-10 sm:px-6 lg:px-8 portrait:pb-0 landscape:items-center landscape:pb-16">
        <div className="pointer-events-auto grid max-w-xl gap-5 landscape:max-w-[min(36rem,42vw)] lg:max-xl:landscape:max-w-[34vw]">
          <p className="text-sm font-semibold tracking-wide text-leaf-deep uppercase">
            {t("eyebrow")}
          </p>
          <h1
            id="home-title"
            className="font-display text-[2.125rem] leading-[1.08] font-semibold text-balance text-forest sm:text-5xl xl:text-6xl"
          >
            {t("title")}
          </h1>
          <p className="max-w-prose text-lg text-ink">{t("line")}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/shop" className={buttonVariants({ size: "lg" })}>
              <ShoppingBag aria-hidden className="size-5" />
              {t("shop")}
            </Link>
            <a
              href={bookUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <MessageCircle aria-hidden className="size-5" />
              {t("book")}
            </a>
          </div>
          <Link
            href={showroomHref}
            className={cn(
              "w-fit rounded-control py-2 font-semibold text-leaf-deep underline decoration-gold decoration-2 underline-offset-[6px] hover:text-forest",
            )}
          >
            {t("showroom")}
          </Link>
        </div>
      </div>
    </section>
  );
}
