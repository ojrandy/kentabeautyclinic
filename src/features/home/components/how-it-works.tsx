import { MessageCircle, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { SectionHeading } from "./section-heading";

function Steps({
  title,
  steps,
  icon,
}: {
  title: string;
  steps: string[];
  icon: React.ReactNode;
}) {
  return (
    <div className="grid content-start gap-6" data-reveal>
      <h3 className="flex items-center gap-3 font-display text-2xl font-semibold text-forest">
        <span className="grid size-11 place-items-center rounded-leaf bg-mint text-leaf [&_svg]:size-5">
          {icon}
        </span>
        {title}
      </h3>
      <ol className="relative grid gap-6 pl-12">
        {/* The gold line through the steps draws itself in as it arrives. */}
        <svg
          aria-hidden
          className="absolute top-3 bottom-3 left-[1.0625rem] h-[calc(100%-1.5rem)] w-px overflow-visible"
          preserveAspectRatio="none"
          viewBox="0 0 1 1"
        >
          <line
            x1="0.5"
            y1="0"
            x2="0.5"
            y2="1"
            pathLength={1}
            vectorEffect="non-scaling-stroke"
            className="stroke-gold"
            strokeWidth={2}
            data-draw
          />
        </svg>
        {steps.map((step, index) => (
          <li key={step} className="relative">
            <span
              aria-hidden
              className="absolute top-0 -left-12 grid size-9 place-items-center rounded-full border-2 border-gold bg-paper font-display text-sm font-semibold text-forest tabular-nums"
            >
              {index + 1}
            </span>
            <p className="pt-1.5 text-lg">{step}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Two short paths: ordering skincare, and booking a service. */
export function HowItWorks() {
  const t = useTranslations("home.how");
  const booking = useTranslations("pages.services");
  return (
    <section
      aria-labelledby="how-title"
      className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 md:py-28 lg:px-8"
    >
      <SectionHeading
        id="how-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
      />
      <div className="grid gap-14 md:grid-cols-2 md:gap-10">
        <Steps
          title={t("orderTitle")}
          steps={t.raw("order") as string[]}
          icon={<ShoppingBag aria-hidden />}
        />
        <Steps
          title={t("bookTitle")}
          steps={booking.raw("steps") as string[]}
          icon={<MessageCircle aria-hidden />}
        />
      </div>
    </section>
  );
}
