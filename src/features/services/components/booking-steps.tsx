import { cn } from "@/lib/utils/cn";

/** Three numbered steps, side by side from `md` and joined by a gold line. */
export function BookingSteps({ steps }: { steps: string[] }) {
  return (
    <ol className="grid gap-6 md:grid-cols-3">
      {steps.map((step, index) => (
        <li
          key={step}
          className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3 md:grid-cols-1"
        >
          {index < steps.length - 1 && (
            <span
              aria-hidden
              className={cn(
                "absolute bg-gold",
                "top-11 left-[1.3125rem] h-[calc(100%-1.25rem)] w-0.5",
                "md:top-[1.3125rem] md:left-11 md:h-0.5 md:w-[calc(100%-1.25rem)]",
              )}
            />
          )}
          <span
            aria-hidden
            className="grid size-11 place-items-center rounded-full border-2 border-gold bg-paper font-display font-semibold text-forest tabular-nums"
          >
            {index + 1}
          </span>
          <p className="pt-2 text-lg text-pretty md:pt-0 md:pr-6">{step}</p>
        </li>
      ))}
    </ol>
  );
}
