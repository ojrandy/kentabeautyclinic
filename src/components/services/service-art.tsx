import { Brush, Flower2, Hand, Scissors, type LucideIcon } from "lucide-react";
import type { ServiceCategory } from "@/config/services";
import { cn } from "@/lib/utils/cn";

// Until the client sends photos of their work (CONTENT, open question 27), a
// service category is drawn as a gold line on mint in the logo's leaf shape,
// never shown with a photo of someone else's work.
const ICONS: Record<ServiceCategory, LucideIcon> = {
  makeup: Brush,
  "spa-massage": Flower2,
  hair: Scissors,
  nails: Hand,
};

/** A service category's picture: the home chapters, the service pages. */
export function ServiceArt({
  category,
  className,
}: {
  category: ServiceCategory;
  className?: string;
}) {
  const Icon = ICONS[category];
  return (
    <div
      aria-hidden
      className={cn(
        "grid aspect-square place-items-center rounded-leaf bg-mint shadow-soft",
        className,
      )}
    >
      <Icon strokeWidth={0.75} className="size-2/5 text-gold" />
    </div>
  );
}
