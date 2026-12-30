import {
  ArrowRight,
  Brush,
  Flower2,
  Hand,
  Leaf,
  Scissors,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/config/services";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { CatalogueImage } from "@/types/catalogue";
import type { Service } from "@/types/services";

// Until the client sends photos of their work (CONTENT, open question 27), each
// service is drawn as a gold line on mint, never shown with someone else's photo.
const ICONS: Record<ServiceCategory, LucideIcon> = {
  makeup: Brush,
  "spa-massage": Flower2,
  hair: Scissors,
  nails: Hand,
};

type Chapter = {
  key: "skincare" | ServiceCategory;
  title: string;
  text: string;
  names: string[];
  href: string;
  link: string;
  Icon: LucideIcon;
};

/**
 * What the clinic does, one chapter at a time: its skincare, then each service
 * category that has a published service. On wide screens a rail beside them
 * marks the one in view; H.5 turns the hero for each.
 */
export function Chapters({
  services,
  skincarePhoto,
  locale,
}: {
  services: Service[];
  skincarePhoto: CatalogueImage | null;
  locale: Locale;
}) {
  const t = useTranslations("home.chapters");
  const categories = useTranslations("services.categories");
  const chapters: Chapter[] = [
    {
      key: "skincare",
      title: t("skincare.title"),
      text: t("skincare.text"),
      names: [],
      href: "/shop",
      link: t("skincare.link"),
      Icon: Leaf,
    },
    ...SERVICE_CATEGORIES.flatMap((category): Chapter[] => {
      const names = services
        .filter((service) => service.category === category)
        .map((service) => service.name[locale]);
      if (names.length === 0) return [];
      return [
        {
          key: category,
          title: categories(category),
          text: t(`${category}.text`),
          names,
          href: `/services#services-${category}`,
          link: t("serviceLink", { category: categories(category) }),
          Icon: ICONS[category],
        },
      ];
    }),
  ];

  return (
    <section
      aria-labelledby="chapters-title"
      className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-16 lg:px-8"
      data-chapters
    >
      <div className="grid content-start gap-3 self-start lg:sticky lg:top-32">
        <p className="text-sm font-semibold tracking-wide text-leaf-deep uppercase">
          {t("eyebrow")}
        </p>
        <h2
          id="chapters-title"
          className="font-display text-3xl leading-tight font-semibold text-balance text-forest md:text-4xl"
        >
          {t("title")}
        </h2>
        <nav
          aria-label={t("label")}
          className="relative mt-6 hidden pl-7 lg:block"
          data-rail
        >
          <span
            aria-hidden
            className="absolute top-1 bottom-1 left-[0.6875rem] w-px bg-gold"
          />
          <span
            aria-hidden
            className="absolute left-1 size-4 rounded-leaf bg-leaf shadow-soft ring-3 ring-paper transition-[top] duration-slow ease-move"
            style={{ top: "calc(var(--rail, 0) * (100% - 1rem))" }}
            data-rail-marker
          />
          <ol className="grid gap-3">
            {chapters.map((chapter) => (
              <li key={chapter.key}>
                <a
                  href={`#chapter-${chapter.key}`}
                  className="block rounded-control py-1 text-muted hover:text-forest data-current:font-semibold data-current:text-forest"
                  data-rail-item
                >
                  {chapter.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <ol className="grid gap-16 lg:gap-0">
        {chapters.map((chapter, index) => (
          <li
            key={chapter.key}
            id={`chapter-${chapter.key}`}
            className="scroll-mt-28 lg:grid lg:min-h-[70svh] lg:items-center"
            data-chapter={chapter.key}
          >
            <article
              className="grid items-center gap-8 md:grid-cols-2 md:gap-12"
              data-reveal
            >
              <div className="relative grid aspect-square place-items-center overflow-hidden rounded-leaf bg-mint shadow-soft">
                {chapter.key === "skincare" && skincarePhoto ? (
                  <Image
                    src={skincarePhoto.url}
                    alt={skincarePhoto.alt[locale]}
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 90vw"
                    className="object-cover"
                  />
                ) : (
                  <chapter.Icon
                    aria-hidden
                    strokeWidth={0.75}
                    className="size-2/5 text-gold"
                  />
                )}
              </div>
              <div className="grid content-start gap-4">
                <p
                  aria-hidden
                  className="font-display text-sm font-semibold text-gold tabular-nums"
                >
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="font-display text-3xl font-semibold text-forest">
                  {chapter.title}
                </h3>
                <p className="text-lg">{chapter.text}</p>
                {chapter.names.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {chapter.names.map((name) => (
                      <li
                        key={name}
                        className="rounded-full border border-line bg-white px-3 py-1 text-sm"
                      >
                        {name}
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  href={chapter.href}
                  className="flex w-fit items-center gap-2 rounded-control py-2 font-semibold text-leaf hover:underline"
                >
                  {chapter.link}
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
              </div>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
