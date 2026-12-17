import { MapPin, MessageCircle, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { helpNavigation, mainNavigation, siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { formatPhone } from "@/lib/utils/phone";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";

const socialNames: Record<keyof typeof siteConfig.social, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

const linkStyles =
  "inline-flex min-h-11 items-center gap-3 rounded-control underline-offset-4 hover:text-lime hover:underline active:text-mint";

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h2 className="mb-2 font-display text-lg font-semibold text-lime">
        {title}
      </h2>
      <ul>{children}</ul>
    </div>
  );
}

/** `whatsapp` holds the clinic's numbers from the dashboard, in E.164. */
export function SiteFooter({ whatsapp }: { whatsapp: readonly string[] }) {
  const t = useTranslations("footer");
  const tNavigation = useTranslations("navigation");
  const { social } = siteConfig;
  const [phone = siteConfig.phone.e164] = whatsapp;

  return (
    <footer data-surface="dark" className="relative bg-forest text-paper">
      {/* The gold curve from the flyers. It overlaps the end of the page above. */}
      <svg
        aria-hidden
        viewBox="0 0 1440 64"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-[calc(100%-1px)] h-8 w-full md:h-16"
      >
        <path
          className="fill-forest"
          d="M0 40C240 2 420 4 660 30s470 40 780-14v48H0Z"
        />
        <path
          className="fill-none stroke-gold"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          d="M0 40C240 2 420 4 660 30s470 40 780-14"
        />
      </svg>

      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 pt-10 pb-8 sm:px-6 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr] lg:px-8 lg:pt-14">
        <div className="max-lg:col-span-2">
          <Logo on="dark" className="h-16" />
          <p className="mt-5 max-w-xs text-fog">{t("tagline")}</p>
        </div>

        <FooterColumn title={t("explore")}>
          {mainNavigation.map(({ key, href }) => (
            <li key={key}>
              <Link href={href} className={linkStyles}>
                {tNavigation(key)}
              </Link>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title={t("follow")}>
          {(Object.keys(socialNames) as (keyof typeof social)[]).map((key) => (
            <li key={key}>
              <a
                href={social[key]}
                target="_blank"
                rel="noopener noreferrer"
                className={linkStyles}
              >
                {socialNames[key]}
                <span className="sr-only">({t("newTab")})</span>
              </a>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title={t("talk")}>
          {whatsapp.map((number, index) => (
            <li key={number}>
              <a
                href={whatsappUrl(number)}
                target="_blank"
                rel="noopener noreferrer"
                className={linkStyles}
              >
                <MessageCircle aria-hidden className="size-5 shrink-0" />
                {t("whatsapp")}
                {/* A second number needs telling apart from the first. */}
                {index > 0 && (
                  <span className="whitespace-nowrap tabular-nums">
                    {formatPhone(number)}
                  </span>
                )}
                <span className="sr-only">({t("newTab")})</span>
              </a>
            </li>
          ))}
          <li>
            <a href={`tel:${phone}`} className={linkStyles}>
              <Phone aria-hidden className="size-5 shrink-0" />
              <span className="sr-only">{t("call")}</span>
              <span className="whitespace-nowrap tabular-nums">
                {formatPhone(phone)}
              </span>
            </a>
          </li>
          <li className="flex min-h-11 items-center gap-3">
            <MapPin aria-hidden className="size-5 shrink-0" />
            {t("location")}
          </li>
        </FooterColumn>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-paper/20 py-6">
          <p className="text-sm text-fog">
            {t("rights", { year: String(new Date().getFullYear()) })}
          </p>
          <nav aria-label={t("help")} className="mr-auto">
            <ul className="flex flex-wrap gap-x-5 text-sm text-fog">
              {helpNavigation.map(({ key, href }) => (
                <li key={key}>
                  <Link href={href} className={linkStyles}>
                    {tNavigation(key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <LanguageSwitch />
        </div>
      </div>
    </footer>
  );
}
