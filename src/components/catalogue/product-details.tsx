import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** A product's details in the visitor's language. */
export type ProductDetailsContent = {
  benefits?: string[];
  usage?: string;
  precautions?: string;
  /** Only when the client has confirmed the real formula. */
  ingredients?: string;
  adultsOnly: boolean;
};

function Section({
  title,
  level,
  children,
}: {
  title: string;
  level: 2 | 3;
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className="border-t border-line pt-4">
      <Heading className="mb-2 font-semibold text-forest">{title}</Heading>
      {children}
    </section>
  );
}

/**
 * Benefits, use, precautions and ingredients, shared by the shop's product
 * page and the showroom panel. For an adults-only product the precautions move
 * to the top in a warning box, so they are read before buying.
 */
export function ProductDetails({
  content,
  headingLevel = 3,
  className,
}: {
  content: ProductDetailsContent;
  /** 2 on a page whose product name is the h1; 3 inside a dialog. */
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const t = useTranslations("product");
  const { benefits, usage, precautions, ingredients, adultsOnly } = content;

  return (
    <div className={cn("grid gap-4", className)}>
      {adultsOnly && (
        <section
          data-adults-only
          className="flex gap-3 rounded-control bg-warning-soft p-4 text-warning ring-1 ring-warning/30 ring-inset"
        >
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <div className="grid gap-1">
            <p className="font-semibold">{t("adultsOnlyNotice")}</p>
            {precautions && (
              <p>
                <span className="font-semibold">{t("precautionsLead")} </span>
                {precautions}
              </p>
            )}
          </div>
        </section>
      )}
      {benefits && benefits.length > 0 && (
        <Section title={t("benefits")} level={headingLevel}>
          <ul className="grid list-disc gap-1 pl-5">
            {benefits.map((benefit) => (
              <li key={benefit}>{benefit}</li>
            ))}
          </ul>
        </Section>
      )}
      {usage && (
        <Section title={t("usage")} level={headingLevel}>
          <p>{usage}</p>
        </Section>
      )}
      {precautions && !adultsOnly && (
        <Section title={t("precautions")} level={headingLevel}>
          <p>{precautions}</p>
        </Section>
      )}
      {ingredients && (
        <Section title={t("ingredients")} level={headingLevel}>
          <p className="text-sm text-muted">{ingredients}</p>
        </Section>
      )}
    </div>
  );
}
