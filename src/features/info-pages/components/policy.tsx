import { useTranslations } from "next-intl";
import { policiesUpdated } from "@/config/site";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { InfoPage, InfoSection, TextBlock, UpdatedOn } from "./page-frame";

type Section = { title: string; body?: string[]; list?: string[] };

/**
 * The privacy page or the terms of sale, from `pages.<kind>.sections`.
 * Retention and the terms' business rules wait for the client's confirmation
 * (CONTENT, "Policies the client must confirm").
 */
export function PolicyPage({
  kind,
  locale,
}: {
  kind: "privacy" | "terms";
  locale: Locale;
}) {
  const t = useTranslations(`pages.${kind}`);
  const terms = useTranslations("pages.terms");
  const sections = t.raw("sections") as Section[];

  return (
    <InfoPage
      eyebrow={t("eyebrow")}
      title={t("title")}
      intro={t("intro")}
      meta={<UpdatedOn date={policiesUpdated} locale={locale} />}
    >
      <div className="grid gap-10">
        {sections.map((section, index) => (
          <InfoSection
            key={section.title}
            id={`${kind}-${index + 1}`}
            title={section.title}
          >
            <TextBlock body={section.body} list={section.list} />
          </InfoSection>
        ))}
        {kind === "terms" && (
          <Link
            href="/delivery"
            className="inline-flex min-h-11 items-center justify-self-start font-semibold text-leaf-deep underline-offset-4 hover:underline"
          >
            {terms("delivery")}
          </Link>
        )}
      </div>
    </InfoPage>
  );
}
