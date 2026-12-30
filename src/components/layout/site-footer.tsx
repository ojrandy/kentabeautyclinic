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

// Every column holds four links, so the columns end level at every width. Keep
// them equal when adding one; phone numbers and the town sit under the logo.
const explore = mainNavigation.filter(({ key }) => key !== "contact");
const help = [
  ...mainNavigation.filter(({ key }) => key === "contact"),
  ...helpNavigation,
];

const linkStyles =
  "inline-flex min-h-11 items-center gap-3 rounded-control underline-offset-4 hover:text-lime hover:underline active:text-mint";

function FooterColumn({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className} data-footer-column>
      <h2 className="mb-2 font-display text-lg font-semibold text-lime">
        {title}
      </h2>
      <ul>{children}</ul>
    </div>
  );
}

function WhatsAppLink({
  number,
  children,
}: {
  number: string;
  children: ReactNode;
}) {
  const t = useTranslations("footer");
  return (
    <a
      href={whatsappUrl(number)}
      target="_blank"
      rel="noopener noreferrer"
      className={linkStyles}
    >
      {children}
      <span className="sr-only">({t("newTab")})</span>
    </a>
  );
}

/** `whatsapp` holds the clinic's numbers from the dashboard, in E.164. */
export function SiteFooter({ whatsapp }: { whatsapp: readonly string[] }) {
  const t = useTranslations("footer");
  const tNavigation = useTranslations("navigation");
  const { social } = siteConfig;
  const [phone = siteConfig.phone.e164, ...otherNumbers] = whatsapp;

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

      <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-10 pb-8 sm:px-6 lg:grid-cols-[1.2fr_2fr] lg:gap-16 lg:px-8 lg:pt-14">
        <div className="grid content-start gap-x-10 gap-y-5 md:max-lg:grid-cols-[1fr_auto]">
          <div>
            <Logo on="dark" className="h-16" />
            <p className="mt-4 max-w-sm text-fog">{t("tagline")}</p>
          </div>
          <ul>
            <li>
              <a href={`tel:${phone}`} className={linkStyles}>
                <Phone aria-hidden className="size-5 shrink-0" />
                <span className="sr-only">{t("call")}</span>
                <span className="whitespace-nowrap tabular-nums">
                  {formatPhone(phone)}
                </span>
              </a>
            </li>
            {otherNumbers.map((number) => (
              <li key={number}>
                <WhatsAppLink number={number}>
                  <MessageCircle aria-hidden className="size-5 shrink-0" />
                  <span className="sr-only">{t("whatsapp")}</span>
                  <span className="whitespace-nowrap tabular-nums">
                    {formatPhone(number)}
                  </span>
                </WhatsAppLink>
              </li>
            ))}
            <li className="flex min-h-11 items-center gap-3">
              <MapPin aria-hidden className="size-5 shrink-0" />
              {t("location")}
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3">
          <FooterColumn title={t("explore")}>
            {explore.map(({ key, href }) => (
              <li key={key}>
                <Link href={href} className={linkStyles}>
                  {tNavigation(key)}
                </Link>
              </li>
            ))}
          </FooterColumn>

          <FooterColumn title={t("help")}>
            {help.map(({ key, href }) => (
              <li key={key}>
                <Link href={href} className={linkStyles}>
                  {tNavigation(key)}
                </Link>
              </li>
            ))}
          </FooterColumn>

          {/* On a phone it spans both columns, two by two. */}
          <FooterColumn
            title={t("follow")}
            className="max-md:col-span-2 max-md:[&_ul]:grid max-md:[&_ul]:grid-cols-2 max-md:[&_ul]:gap-x-6"
          >
            <li>
              <WhatsAppLink number={phone}>{t("whatsapp")}</WhatsAppLink>
            </li>
            {(Object.keys(socialNames) as (keyof typeof social)[]).map(
              (key) => (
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
              ),
            )}
          </FooterColumn>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 border-t border-paper/20 py-6">
          <p className="text-sm text-fog">
            {t("rights", { year: String(new Date().getFullYear()) })}
          </p>
          <LanguageSwitch />
        </div>
      </div>
    </footer>
  );
}
