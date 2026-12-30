import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { ServiceArt } from "@/components/services/service-art";
import { buttonVariants } from "@/components/ui/button-variants";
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
import { ServiceList } from "@/features/services/components/service-list";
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

  return (
    <InfoPage
      eyebrow={services("eyebrow")}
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
                description: service.description?.[locale],
                priceXaf: service.priceXaf,
                priceFrom: service.priceFrom,
              },
              name,
              locale,
              path,
            ),
          ),
          faqData(t.raw("page.questions") as ServiceQuestion[]),
        )}
      />
      <div className="-mt-6 md:-mt-10">
        <Breadcrumb
          crumbs={[
            { label: services("eyebrow"), href: "/services" },
            { label: name },
          ]}
        />
      </div>
      <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:items-start">
        <InfoSection id="service-menu" title={t("page.menuTitle")}>
          <ServiceList services={items} />
        </InfoSection>
        <div className="grid gap-5 md:sticky md:top-32">
          <ServiceArt category={category} className="hidden md:grid" />
          <a
            href={whatsappUrl(phone, t("askMessage"))}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ className: "md:w-full" })}
          >
            <MessageCircle aria-hidden className="size-5" />
            {t("ask")}
          </a>
        </div>
      </div>
      <InfoSection id="service-questions" title={t("page.questionsTitle")}>
        <ServiceQuestions />
      </InfoSection>
    </InfoPage>
  );
}
