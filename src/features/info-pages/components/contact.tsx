import { AtSign, MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { formatPhone } from "@/lib/utils/phone";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import { InfoPage } from "./page-frame";

const SOCIAL_NAMES: Record<keyof typeof siteConfig.social, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

function Card({
  id,
  title,
  icon,
  children,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid content-start gap-3 rounded-panel border border-line bg-white p-5 shadow-soft md:p-6"
    >
      <h2
        id={id}
        className="flex items-center gap-3 font-display text-xl font-semibold text-forest"
      >
        <span className="grid size-10 place-items-center rounded-full bg-mint text-leaf [&_svg]:size-5">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** `whatsapp` holds the clinic's numbers from the dashboard, in E.164. */
export function ContactPage({ whatsapp }: { whatsapp: readonly string[] }) {
  const t = useTranslations("pages.contact");
  const pages = useTranslations("pages");
  const footer = useTranslations("footer");
  const [first = siteConfig.phone.e164] = whatsapp;

  return (
    <InfoPage eyebrow={t("eyebrow")} title={t("title")} intro={t("intro")}>
      <div className="grid gap-4 md:grid-cols-2">
        <Card
          id="contact-whatsapp"
          title={t("whatsappTitle")}
          icon={<MessageCircle aria-hidden />}
        >
          <p>{t("whatsappText")}</p>
          <div className="flex flex-wrap gap-2">
            {whatsapp.map((number, index) => (
              <a
                key={number}
                href={whatsappUrl(number, pages("whatsappQuestion"))}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: index === 0 ? "primary" : "secondary",
                })}
              >
                {index === 0
                  ? t("whatsappButton")
                  : t("whatsappNumber", { phone: formatPhone(number) })}
                <span className="sr-only">({footer("newTab")})</span>
              </a>
            ))}
          </div>
        </Card>

        <Card
          id="contact-call"
          title={t("callTitle")}
          icon={<Phone aria-hidden />}
        >
          <a
            href={`tel:${first}`}
            className="inline-flex min-h-11 items-center font-semibold text-leaf-deep tabular-nums underline-offset-4 hover:underline"
          >
            {t("call", { phone: formatPhone(first) })}
          </a>
        </Card>

        <Card
          id="contact-find"
          title={t("findTitle")}
          icon={<MapPin aria-hidden />}
        >
          <p>{t("findText")}</p>
        </Card>

        <Card
          id="contact-follow"
          title={t("followTitle")}
          icon={<AtSign aria-hidden />}
        >
          <ul className="flex flex-wrap gap-2">
            {(Object.keys(SOCIAL_NAMES) as (keyof typeof SOCIAL_NAMES)[]).map(
              (key) => (
                <li key={key}>
                  <a
                    href={siteConfig.social[key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    {SOCIAL_NAMES[key]}
                    <span className="sr-only">({footer("newTab")})</span>
                  </a>
                </li>
              ),
            )}
          </ul>
        </Card>

        <Card
          id="contact-order"
          title={t("orderTitle")}
          icon={<Truck aria-hidden />}
        >
          <p>{t("orderText")}</p>
          <Link
            href="/delivery"
            className="inline-flex min-h-11 items-center font-semibold text-leaf-deep underline-offset-4 hover:underline"
          >
            {t("delivery")}
          </Link>
        </Card>
      </div>
    </InfoPage>
  );
}
