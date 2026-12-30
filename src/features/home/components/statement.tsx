import Image from "next/image";
import { useTranslations } from "next-intl";
import { CLINIC_PHOTOS } from "@/config/clinic-photos";

/** The brand story in one line, beside a photo. Its words light up on scroll. */
export function Statement() {
  const t = useTranslations("home");
  const words = t("statement").split(" ");
  const photo = CLINIC_PHOTOS.welcome;
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 pt-4 pb-20 sm:px-6 md:grid-cols-2 md:gap-14 md:pb-28 lg:px-8">
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-panel bg-mint md:aspect-square"
        data-reveal
      >
        <Image
          src={photo.src}
          alt={t("statementAlt")}
          fill
          sizes="(min-width: 1280px) 37rem, (min-width: 768px) 48vw, 92vw"
          className="object-cover"
          style={{ objectPosition: photo.position }}
        />
      </div>
      <p
        className="font-display text-4xl leading-tight font-semibold text-balance text-forest lg:text-6xl lg:leading-[1.1]"
        data-statement
      >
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
