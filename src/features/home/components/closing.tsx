import { useTranslations } from "next-intl";

/** One short line in the brand's voice before the footer. */
export function Closing() {
  const t = useTranslations("home");
  return (
    <section className="mx-auto max-w-7xl px-4 pt-8 pb-24 text-center sm:px-6 md:pb-32 lg:px-8">
      <p
        className="font-display text-4xl font-semibold text-balance text-forest md:text-6xl"
        data-reveal
      >
        {t("closing")}
      </p>
    </section>
  );
}
