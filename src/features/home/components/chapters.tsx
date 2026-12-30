import { useTranslations } from "next-intl";
import { CLINIC_PHOTOS } from "@/config/clinic-photos";
import { SERVICE_CATEGORIES } from "@/config/services";
import type { Service } from "@/types/services";
import { PhotoPanels, type Panel } from "./photo-panels";
import { SectionHeading } from "./section-heading";

/**
 * What the clinic does, in photos: its skincare, then each service category
 * that has a published service.
 */
export function Chapters({ services }: { services: Service[] }) {
  const t = useTranslations("home.chapters");
  const categories = useTranslations("services.categories");
  const panels: Panel[] = [
    {
      key: "skincare",
      title: t("skincare.title"),
      text: t("skincare.text"),
      alt: t("skincare.alt"),
      link: t("skincare.link"),
      href: "/shop",
      photo: CLINIC_PHOTOS.skincare,
    },
    ...SERVICE_CATEGORIES.filter((category) =>
      services.some((service) => service.category === category),
    ).map((category) => ({
      key: category,
      title: categories(category),
      text: t(`${category}.text`),
      alt: t(`${category}.alt`),
      link: t("serviceLink", { category: categories(category) }),
      href: `/services/${category}`,
      photo: CLINIC_PHOTOS[category],
    })),
  ];

  return (
    <section
      aria-labelledby="chapters-title"
      className="mx-auto grid max-w-7xl gap-8 py-16 md:py-20 lg:px-8 lg:py-12"
      data-chapters
    >
      <SectionHeading
        id="chapters-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        className="max-w-none px-4 sm:px-6 lg:px-0"
      />
      <PhotoPanels panels={panels} />
    </section>
  );
}
