import { ArrowRight } from "lucide-react";
import { getImageProps } from "next/image";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";

const STILL = "/showroom/showroom-open";

/** The rendered open showroom, growing to full width as it scrolls in. */
export function ShowroomTeaser({
  href,
  halls,
}: {
  href: string;
  halls: string[];
}) {
  const t = useTranslations("home.showroom");
  const common = { alt: t("alt"), sizes: "(min-width: 1280px) 1216px, 100vw" };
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
      aria-labelledby="showroom-title"
      className="bg-forest text-paper"
      data-surface="dark"
      data-teaser
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="grid max-w-2xl gap-3" data-reveal>
            <p className="text-sm font-semibold tracking-wide text-lime uppercase">
              {t("eyebrow")}
            </p>
            <h2
              id="showroom-title"
              className="font-display text-3xl leading-tight font-semibold text-balance md:text-4xl"
            >
              {t("title")}
            </h2>
            <p className="text-lg text-fog">{t("text")}</p>
          </div>
          <Link
            href={href}
            className={buttonVariants({ variant: "accent", size: "lg" })}
          >
            {t("enter")}
            <ArrowRight aria-hidden className="size-5" />
          </Link>
        </div>
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className="block overflow-hidden rounded-panel shadow-overlay"
          data-grow
        >
          <picture>
            <source media="(orientation: portrait)" srcSet={portrait} />
            <source media="(orientation: landscape)" srcSet={landscape} />
            <img
              {...image}
              alt=""
              loading="lazy"
              className="aspect-[4/5] w-full object-cover sm:aspect-[16/9]"
            />
          </picture>
        </Link>
        <ul aria-label={t("hallsLabel")} className="flex flex-wrap gap-2">
          {halls.map((hall) => (
            <li
              key={hall}
              className="rounded-full border border-fog/40 px-3 py-1 text-sm text-fog"
            >
              {hall}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
