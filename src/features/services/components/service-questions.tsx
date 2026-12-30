import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

export type ServiceQuestion = { q: string; a: string };

/** Short answers about booking, as plain <details>, which open without JavaScript. */
export function ServiceQuestions() {
  const t = useTranslations("services.page");
  const items = t.raw("questions") as ServiceQuestion[];
  return (
    <div className="grid gap-3">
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
  );
}
