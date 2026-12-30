import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "./section-heading";

export type Question = { q: string; a: string };

/**
 * Short answers from the delivery, payment and services pages. Plain
 * <details>, so each opens with or without JavaScript.
 */
export function Questions() {
  const t = useTranslations("home.questions");
  const items = t.raw("items") as Question[];
  return (
    <section
      aria-labelledby="questions-title"
      className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:py-28 lg:px-8"
    >
      <div className="grid content-start gap-4">
        <SectionHeading
          id="questions-title"
          eyebrow={t("eyebrow")}
          title={t("title")}
        />
        <Link
          href="/delivery"
          className="w-fit rounded-control py-2 font-semibold text-leaf hover:underline"
        >
          {t("more")}
        </Link>
      </div>
      <div className="grid gap-3" data-reveal>
        {items.map((item) => (
          <details
            key={item.q}
            className="group rounded-panel border border-line bg-white open:shadow-soft"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-panel px-5 py-3 font-semibold text-forest [&::-webkit-details-marker]:hidden">
              {item.q}
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 transition-transform duration-base group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="px-5 pb-5">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
