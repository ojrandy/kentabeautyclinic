import { Check, MessageCircle, ShoppingBag, Sparkles } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { SHOWROOM_PATH } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import { InfoPage, InfoSection } from "./page-frame";

/**
 * The brand story, rewritten from brand/copy/brand-story.txt without its
 * superlatives or "100% natural" (CONTENT, claims).
 */
export function AboutPage({ whatsapp }: { whatsapp: string }) {
  const t = useTranslations("pages.about");
  const pages = useTranslations("pages");
  const footer = useTranslations("footer");
  const values = t.raw("values") as string[];

  return (
    <InfoPage eyebrow={t("eyebrow")} title={t("title")} intro={t("intro")}>
      {/* A Blender render of the showroom, the same the home page shows. */}
      <Image
        src="/showroom/entrance/landscape.webp"
        alt={t("imageAlt")}
        width={1920}
        height={1080}
        sizes="(min-width: 1024px) 976px, 100vw"
        priority
        className="aspect-[16/9] w-full rounded-panel bg-mint object-cover shadow-soft"
      />

      <div className="grid gap-12 md:grid-cols-2 md:gap-10">
        <InfoSection id="about-line" title={t("lineTitle")}>
          <p>{t("lineText")}</p>
          <p>{t("lineCare")}</p>
        </InfoSection>
        <InfoSection id="about-services" title={t("servicesTitle")}>
          <p>{t("servicesText")}</p>
          <Link
            href="/services"
            className={buttonVariants({
              variant: "secondary",
              className: "justify-self-start",
            })}
          >
            <Sparkles aria-hidden className="size-5" />
            {t("services")}
          </Link>
        </InfoSection>
      </div>

      <InfoSection id="about-mission" title={t("missionTitle")}>
        <p className="text-lg">{t("mission")}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {values.map((value) => (
            <li
              key={value}
              className="flex gap-3 rounded-panel border border-line bg-white p-4"
            >
              <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-leaf" />
              {value}
            </li>
          ))}
        </ul>
      </InfoSection>

      <section
        aria-labelledby="about-visit"
        data-surface="dark"
        className="grid gap-4 rounded-panel bg-forest p-6 text-paper md:p-8"
      >
        <h2
          id="about-visit"
          className="font-display text-2xl font-semibold md:text-3xl"
        >
          {t("visitTitle")}
        </h2>
        <p className="max-w-2xl text-paper/90">{t("visitText")}</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={SHOWROOM_PATH}
            className={buttonVariants({ variant: "accent" })}
          >
            {t("showroom")}
          </Link>
          <Link href="/shop" className={buttonVariants({ variant: "ghost" })}>
            <ShoppingBag aria-hidden className="size-5" />
            {t("shop")}
          </Link>
          <a
            href={whatsappUrl(whatsapp, pages("whatsappQuestion"))}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "ghost" })}
          >
            <MessageCircle aria-hidden className="size-5" />
            {footer("whatsapp")}
            <span className="sr-only">({footer("newTab")})</span>
          </a>
        </div>
      </section>
    </InfoPage>
  );
}
