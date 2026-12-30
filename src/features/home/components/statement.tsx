import { useTranslations } from "next-intl";

/** One sentence from the brand story. Its words light up as it scrolls past. */
export function Statement() {
  const t = useTranslations("home");
  const words = t("statement").split(" ");
  return (
    <section
      className="mx-auto max-w-5xl px-4 py-24 sm:px-6 md:py-36 lg:px-8"
      data-statement
    >
      <p className="font-display text-3xl leading-snug font-semibold text-balance text-forest md:text-5xl md:leading-tight">
        {words.map((word, index) => (
          <span key={index} data-word>
            {word}
            {index < words.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
    </section>
  );
}
