import { Hammer } from "lucide-react";
import { useTranslations } from "next-intl";
import type { AdminSection } from "../nav";

/** Holds a section's place in the frame until its own prompt builds it. */
export function PendingSection({ section }: { section: AdminSection }) {
  const t = useTranslations("admin");
  return (
    <div className="grid gap-6">
      <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
        {t(`nav.${section}`)}
      </h1>
      <div className="flex items-start gap-3 rounded-panel bg-mint p-5 text-leaf-deep">
        <Hammer aria-hidden className="mt-0.5 size-5 shrink-0" />
        <p>{t("pending")}</p>
      </div>
    </div>
  );
}
