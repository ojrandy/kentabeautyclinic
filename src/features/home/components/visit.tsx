import { MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { formatPhone } from "@/lib/utils/phone";
import { SectionHeading } from "./section-heading";

/**
 * Where to find the clinic. The street address and opening hours wait for
 * the client (CONTENT, open question 24), so this says Buea and offers
 * WhatsApp, as the contact page does, and leaves the map out.
 */
export function Visit({
  whatsappUrl,
  phone,
  delivery,
}: {
  whatsappUrl: string;
  /** E.164, the clinic's first WhatsApp number. */
  phone: string;
  /** The zone with a fixed fee, already formatted, if there is one. */
  delivery: { zone: string; fee: string } | null;
}) {
  const t = useTranslations("home.visit");
  const footer = useTranslations("footer");
  return (
    <section aria-labelledby="visit-title" className="bg-mint">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-2 md:items-center md:py-28 lg:px-8">
        <SectionHeading
          id="visit-title"
          eyebrow={t("eyebrow")}
          title={t("title")}
        >
          <p>{t("text")}</p>
        </SectionHeading>
        <div
          className="grid gap-5 rounded-panel bg-forest p-6 text-paper shadow-raised md:p-8"
          data-surface="dark"
          data-reveal
        >
          <ul className="grid gap-3">
            <li className="flex gap-3">
              <MapPin
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-lime"
              />
              {footer("location")}
            </li>
            <li className="flex gap-3">
              <Phone aria-hidden className="mt-0.5 size-5 shrink-0 text-lime" />
              <a href={`tel:${phone}`} className="hover:underline">
                {t("call", { phone: formatPhone(phone) })}
              </a>
            </li>
            {delivery && (
              <li className="flex gap-3">
                <Truck
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-lime"
                />
                {t("delivery", delivery)}
              </li>
            )}
          </ul>
          <div className="flex flex-wrap gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "accent" })}
            >
              <MessageCircle aria-hidden className="size-5" />
              {t("whatsapp")}
            </a>
            <Link
              href="/contact"
              className={buttonVariants({
                variant: "ghost",
                className: "text-paper",
              })}
            >
              {t("contact")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
