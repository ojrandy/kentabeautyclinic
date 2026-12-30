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
  // From md, both paths share the parent's four rows (title and three steps),
  // so each step lines up with its neighbour however its text wraps.
  return (
    <div
      className="grid content-start gap-6 md:row-span-4 md:grid-rows-subgrid"
      data-reveal
    >
      <h3 className="flex items-center gap-3 font-display text-2xl font-semibold text-forest">
        <span className="grid size-11 place-items-center rounded-leaf bg-mint text-leaf [&_svg]:size-5">
          {icon}
        </span>
        {title}
      </h3>
      <ol className="grid gap-6 md:row-span-3 md:grid-rows-subgrid">
        {steps.map((step, index) => (
          <li key={step} className="relative pl-14">
            {/* The gold line to the next step draws itself in as it arrives. */}
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className="absolute top-11 left-[1.3125rem] h-[calc(100%-1.25rem)] w-0.5 bg-gold"
                data-draw
              />
            )}
            <span
              aria-hidden
              className="absolute top-0 left-0 grid size-11 place-items-center rounded-full border-2 border-gold bg-paper font-display text-base font-semibold text-forest tabular-nums"
            >
              {index + 1}
            </span>
            <p className="min-h-11 pt-2 text-lg">{step}</p>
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
      <div className="grid gap-14 md:grid-cols-2 md:gap-x-10 md:gap-y-6">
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
