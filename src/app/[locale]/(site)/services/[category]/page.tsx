import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { ServiceArt } from "@/components/services/service-art";
import { buttonVariants } from "@/components/ui/button-variants";
import { hasServicePhoto } from "@/config/clinic-photos";
import { SERVICE_CATEGORIES } from "@/config/services";
import { Breadcrumb } from "@/features/catalogue/components/breadcrumb";
import {
  InfoPage,
  InfoSection,
} from "@/features/info-pages/components/page-frame";
import {
  categoryPath,
  isServiceCategory,
} from "@/features/services/categories";
import { BookingSteps } from "@/features/services/components/booking-steps";
import { CategoryCards } from "@/features/services/components/category-cards";
import { ServiceCards } from "@/features/services/components/service-cards";
import {
  ServiceQuestions,
  type ServiceQuestion,
} from "@/features/services/components/service-questions";
import { getServices } from "@/features/services/server/queries";
import { routing } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";
import { pageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbData,
  businessData,
  faqData,
  graph,
  serviceData,
} from "@/lib/seo/structured-data";
import { whatsappUrl } from "@/lib/utils/whatsapp";

type Tip = { title: string; text: string };
type Props = { params: Promise<{ locale: string; category: string }> };

// Refreshed every five minutes, and at once when the dashboard saves a service.
export const revalidate = 300;
// The four categories are fixed in the database; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    SERVICE_CATEGORIES.map((category) => ({ locale, category })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params;
  if (!hasLocale(routing.locales, locale) || !isServiceCategory(category))
    return {};
  const t = await getTranslations({
    locale,
    namespace: "services",
  });

  return pageMetadata({
    locale,
    path: categoryPath(category),
    title: t(`page.categories.${category}.metaTitle`),
    description: t(`page.categories.${category}.metaDescription`),
  });
}

export default async function ServiceCategoryPage({ params }: Props) {
  const { locale, category } = await params;
  if (!hasLocale(routing.locales, locale) || !isServiceCategory(category))
    notFound();
  setRequestLocale(locale);

  const [all, contact, t, services, meta] = await Promise.all([
    getServices(),
    getClinicContact(),
    getTranslations({ locale, namespace: "services" }),
    getTranslations({ locale, namespace: "pages.services" }),
    getTranslations({ locale, namespace: "meta" }),
  ]);
  const items = all.filter((service) => service.category === category);
  // A category staff have emptied or unpublished has no page.
  if (items.length === 0) notFound();

  const name = t(`categories.${category}`);
  const page = (key: "title" | "intro" | "metaDescription") =>
    t(`page.categories.${category}.${key}`);
  const path = categoryPath(category);
  const phone = contact.whatsapp[0];
  const questions = [
    ...(t.raw(`page.categories.${category}.questions`) as ServiceQuestion[]),
    ...(t.raw("page.questions") as ServiceQuestion[]),
  ];
  const tips = t.raw(`page.categories.${category}.tips`) as Tip[];
  const others = all.filter((service) => service.category !== category);
  const ask = (className: string) => (
    <a
      href={whatsappUrl(phone, t("askMessage"))}
      target="_blank"
      rel="noreferrer"
      className={buttonVariants({ className })}
    >
      <MessageCircle aria-hidden className="size-5" />
      {t("ask")}
    </a>
  );

  return (
    <InfoPage
      wide
      above={
        <Breadcrumb
          crumbs={[
            { label: services("eyebrow"), href: "/services" },
            { label: name },
          ]}
        />
      }
      actions={ask("mt-2 justify-self-start")}
      media={
        <ServiceArt
          photo={category}
          priority
          sizes="(min-width: 768px) 38rem, 92vw"
          className="aspect-[4/3]"
        />
      }
      eyebrow={name}
      title={page("title")}
      intro={page("intro")}
    >
      <JsonLd
        data={graph(
          businessData({
            locale,
            telephone: phone,
            description: meta("description"),
          }),
          breadcrumbData(
            [
              { name: services("eyebrow"), path: "/services" },
              { name, path },
            ],
            locale,
          ),
          ...items.map((service) =>
            serviceData(
              {
                slug: service.slug,
                name: service.name[locale],
                description:
                  service.description?.[locale] ??
                  (hasServicePhoto(service.slug)
                    ? t(`about.${service.slug}`)
                    : undefined),
                priceXaf: service.priceXaf,
                priceFrom: service.priceFrom,
              },
              name,
              locale,
              path,
            ),
          ),
          faqData(questions),
        )}
      />
      <InfoSection
        id="service-menu"
        title={t("page.menuTitle")}
        className="max-w-none gap-6"
      >
        <ServiceCards services={items} />
        <p className="text-sm text-muted">{t("page.photoNote")}</p>
      </InfoSection>
      <InfoSection
        id="service-how"
        title={services("howTitle")}
        className="max-w-none gap-8"
      >
        <BookingSteps steps={services.raw("steps") as string[]} />
      </InfoSection>
      <InfoSection
        id="service-tips"
        title={t("page.tipsTitle")}
        className="max-w-none gap-6 rounded-panel bg-mint p-6 md:p-10"
      >
        <ul className="grid gap-6 md:grid-cols-3">
          {tips.map((tip) => (
            <li
              key={tip.title}
              className="grid content-start gap-1 border-t-2 border-gold pt-4"
            >
              <h3 className="font-display text-lg font-semibold text-forest">
                {tip.title}
              </h3>
              <p className="text-pretty">{tip.text}</p>
            </li>
          ))}
        </ul>
      </InfoSection>
      <InfoSection
        id="service-questions"
        title={t("page.questionsTitle")}
        className="max-w-none gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
      >
        <ServiceQuestions items={questions} />
      </InfoSection>
      {others.length > 0 && (
        <InfoSection
          id="service-others"
          title={t("page.othersTitle")}
          className="max-w-none gap-6"
        >
          <CategoryCards services={others} locale={locale} />
        </InfoSection>
      )}
    </InfoPage>
  );
}
